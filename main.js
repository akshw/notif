import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { SendMessageCommand } from "@aws-sdk/client-sqs";
import { sqsClient } from "./sqsClient.js";

dotenv.config();
const PORT = process.env.PORT;
const QUEUE_URL = process.env.QUEUE_URL;
const API_KEY = process.env.API_KEY;

const app = express();
app.use(express.json());
app.use(cors());

app.get("/", (req, res) => {
  res.status(200).send("Notification system main server");
});

app.get("/health", (req, res) => {
  res
    .status(200)
    .json({ status: "healthy", service: "notification-system main server" });
});

const sendEmailToQueue = async (emailData) => {
  const params = {
    QueueUrl: QUEUE_URL,
    MessageBody: JSON.stringify(emailData),
    MessageGroupId: "email-notification",
    MessageDeduplicationId: Date.now().toString(),
  };

  try {
    const data = await sqsClient.send(new SendMessageCommand(params));
    console.log(`Message sent ${data.MessageId}`);
    return data;
  } catch (err) {
    console.log("Error sending message", err);
    throw err;
  }
};

app.post("/send/email", async (req, res) => {
  try {
    const api_key = req.headers.authorization?.replace("Bearer ", "");
    if (!api_key) {
      return res.status(400).json({
        error: "Missing Api Key",
      });
    }
    const { to, from, subject, body } = req.body;

    if (!from || !to || !subject || !body) {
      return res.status(400).json({
        error: "Missing required fields: to, subject, body",
      });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to)) {
      return res.status(400).json({
        error: "Invalid email format",
      });
    }

    const emailData = {
      type: "email",
      to,
      from,
      subject,
      body,
      timestamp: new Date().toISOString(),
      attempts: 0,
    };

    await sendEmailToQueue(emailData);

    res.status(200).json({
      success: true,
      message: "Email notification queued successfully",
      data: {
        to,
        subject,
        timestamp: emailData.timestamp,
      },
    });
    console.log(`Email added to queue ${emailData}`);
  } catch (error) {
    console.error("Error queuing email:", error);
    res.status(500).json({
      error: "Failed to queue email notification",
      details: error.message,
    });
  }
});

app.listen(PORT || 3000, () => {
  console.log(`Server is running on ${PORT}`);
});
