import { SendEmailCommand } from "@aws-sdk/client-ses";
import { sesClient } from "./sesClient.js";

const params = {
  Source: "noreply@offerbeez.in",
  Destination: {
    ToAddresses: ["noreply@offerbeez.in"],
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

const sendEmail = async () => {
  try {
    const command = new SendEmailCommand(params);
    const response = await sesClient.send(command);
    console.log("Email sent successfully! Message ID:", response.MessageId);
  } catch (error) {
    console.error("Error sending email:", error.message);
  }
};

sendEmail();
