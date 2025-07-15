import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASSWORD = process.env.SMTP_PASSWORD;

// Configure SMTP transport
const transporter = nodemailer.createTransport({
  host: "email-smtp.ap-south-1.amazonaws.com",
  port: 587,
  secure: false, // Use TLS
  auth: {
    user: SMTP_USER,
    pass: SMTP_PASSWORD,
  },
});

// Email details
const mailOptions = {
  from: "noreply@offerbeez.in", // Verified subdomain email
  to: "noreply@offerbeez.in", // In sandbox mode, must be verified
  subject: "Test Email from nodemailer",
  text: "This is a test email sent from a subdomain via nodemailer.",
  html: "<p>yo yo yo.</p>",
};

// Send email
transporter.sendMail(mailOptions, (error, info) => {
  if (error) {
    return console.error("Error sending email:", error);
  }
  console.log("Email sent successfully! Message ID:", info.messageId);
});
