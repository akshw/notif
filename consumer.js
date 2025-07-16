import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import {
  ReceiveMessageCommand,
  DeleteMessageCommand,
} from "@aws-sdk/client-sqs";
import { sqsClient } from "./sqsClient.js";
import { SendEmailCommand } from "@aws-sdk/client-ses";
import { sesClient } from "./sesClient.js";

dotenv.config();

const app = express();
const PORT = 4000;
const QUEUE_URL = process.env.QUEUE_URL;

app.use(express.json());
app.use(cors());

let processedEmails = 0;
let failedEmails = 0;
let isPolling = false;

app.get("/", (req, res) => {
  res.status(200).json({
    msg: "Notification service consumer",
    stats: {
      processed: processedEmails,
      failed: failedEmails,
      isPolling: isPolling,
    },
  });
});

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "healthy",
    service: "notification-consumer",
    timestamp: new Date().toISOString(),
  });
});

app.get("/stats", (req, res) => {
  res.status(200).json({
    processedEmails,
    failedEmails,
    isPolling,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

const sendEmailViaSES = async (emailData) => {
  const { to, from, subject, body } = emailData;

  const params = {
    Source: from,
    Destination: {
      ToAddresses: [to],
    },
    Message: {
      Subject: {
        Data: subject,
        Charset: "UTF-8",
      },
      Body: {
        Text: {
          Data: body,
          Charset: "UTF-8",
        },
        Html: {
          Data: `<p>${body.replace(/\n/g, "<br>")}</p>`,
          Charset: "UTF-8",
        },
      },
    },
  };

  try {
    const command = new SendEmailCommand(params);
    const response = await sesClient.send(command);
    console.log(
      `Email sent successfully! MessageId: ${response.MessageId}, To: ${to}`
    );
    return {
      success: true,
      messageId: response.MessageId,
      to: to,
    };
  } catch (error) {
    console.error(`Error sending email to ${to}:`, error.message);
    throw error;
  }
};

const receiveMessages = async () => {
  const params = {
    QueueUrl: QUEUE_URL,
    MaxNumberOfMessages: 10,
    WaitTimeSeconds: 20,
    VisibilityTimeout: 60,
  };

  try {
    const command = new ReceiveMessageCommand(params);
    const response = await sqsClient.send(command);
    return response.Messages || [];
  } catch (error) {
    console.error("Error receiving messages from SQS:", error.message);
    return [];
  }
};

const deleteMessage = async (receiptHandle) => {
  const params = {
    QueueUrl: QUEUE_URL,
    ReceiptHandle: receiptHandle,
  };

  try {
    const command = new DeleteMessageCommand(params);
    await sqsClient.send(command);
    console.log("Message deleted from queue");
  } catch (error) {
    console.error("Error deleting message from queue:", error.message);
    throw error;
  }
};

const processMessage = async (message) => {
  try {
    const emailData = JSON.parse(message.Body);
    console.log(`Processing email: ${emailData.subject} -> ${emailData.to}`);

    if (
      !emailData.to ||
      !emailData.from ||
      !emailData.subject ||
      !emailData.body
    ) {
      throw new Error("Invalid email data: missing required fields");
    }

    const result = await sendEmailViaSES(emailData);

    await deleteMessage(message.ReceiptHandle);

    processedEmails++;
    console.log(`Email processed successfully: ${result.messageId}`);

    return { success: true, result };
  } catch (error) {
    console.error("Error processing message:", error.message);
    failedEmails++;

    // Don't delete message on error - let it return to queue for retry
    // SQS will handle retry logic and eventual move to DLQ if configured

    return { success: false, error: error.message };
  }
};

// Main polling function
const pollMessages = async () => {
  if (isPolling) {
    console.log("Already polling, skipping...");
    return;
  }

  isPolling = true;
  console.log("Starting to poll for messages...");

  try {
    const messages = await receiveMessages();

    if (messages.length === 0) {
      console.log("No messages received");
    } else {
      console.log(`Received ${messages.length} message(s)`);

      // Process messages concurrently
      const promises = messages.map(processMessage);
      const results = await Promise.allSettled(promises);

      // Log results
      const successful = results.filter(
        (r) => r.status === "fulfilled" && r.value.success
      ).length;
      const failed = results.filter(
        (r) => r.status === "rejected" || !r.value.success
      ).length;

      console.log(`Batch complete: ${successful} successful, ${failed} failed`);
    }
  } catch (error) {
    console.error("Error in polling cycle:", error.message);
  } finally {
    isPolling = false;
  }
};

// Start polling when server starts
let pollingInterval;

const startPolling = () => {
  console.log("Starting SQS polling service...");

  // Poll immediately
  pollMessages();

  // Then poll every 30 seconds
  pollingInterval = setInterval(pollMessages, 30000);
};

const stopPolling = () => {
  if (pollingInterval) {
    clearInterval(pollingInterval);
    console.log("Stopped SQS polling");
  }
};

// API endpoints to control polling
app.post("/start-polling", (req, res) => {
  if (pollingInterval) {
    return res.status(400).json({ error: "Polling already active" });
  }

  startPolling();
  res.status(200).json({ message: "Polling started" });
});

app.post("/stop-polling", (req, res) => {
  stopPolling();
  res.status(200).json({ message: "Polling stopped" });
});

app.post("/poll-once", async (req, res) => {
  try {
    await pollMessages();
    res.status(200).json({ message: "Manual poll completed" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("SIGTERM received, shutting down gracefully");
  stopPolling();
  process.exit(0);
});

process.on("SIGINT", () => {
  console.log("SIGINT received, shutting down gracefully");
  stopPolling();
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`Consumer server running on port ${PORT}`);
  console.log(`Queue URL: ${QUEUE_URL}`);
  console.log(`Stats available at: http://localhost:${PORT}/stats`);

  // Start polling automatically when server starts
  startPolling();
});
