import { SendEmailCommand } from "@aws-sdk/client-ses";
import { sesClient } from "./sesClient.js";
// Initialize SES client

// Email parameters
const params = {
  Source: "noreply@offerbeez.in", // Must match your verified domain
  Destination: {
    ToAddresses: ["noreply@offerbeez.in"], // In sandbox mode, must be verified
  },
  Message: {
    Subject: {
      Data: "Test Email from AWS SES",
    },
    Body: {
      Text: {
        Data: "This is a test email sent from your domain via AWS SES.",
      },
      Html: {
        Data: "<p>This is a test email sent from your domain via AWS SES.</p>",
      },
    },
  },
};

// Function to send email
const sendEmail = async () => {
  try {
    const command = new SendEmailCommand(params);
    const response = await sesClient.send(command);
    console.log("Email sent successfully! Message ID:", response.MessageId);
  } catch (error) {
    console.error("Error sending email:", error.message);
  }
};

// Execute the function
sendEmail();
