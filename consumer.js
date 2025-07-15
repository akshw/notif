import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { ReceiveMessageCommand } from "@aws-sdk/client-sqs";
import { sqsClient } from "./sqsClient";
import { SendEmailCommand } from "@aws-sdk/client-ses";
import { sqsClient } from "./sqsClient";

dotenv.config();

const app = express();
const PORT = 4000;
const QUEUE_URL = process.env.QUEUE_URL;

app.use(express.json());
app.use(cors());

app.get("/", (req, res) => {
  res.status(200).json({
    msg: `Notification service consumer`,
  });
});

app.get("/health", (req, res) => {
  res.status(200).json({ status: "healthy", service: "notification-consumer" });
});

app.listen(PORT || 4000, () => {
  console.log(`Server running on port ${PORT}`);
});
