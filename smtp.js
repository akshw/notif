import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASSWORD = process.env.SMTP_PASSWORD;

const transporter = nodemailer.createTransport({
  host: "email-smtp.ap-south-1.amazonaws.com",
  port: 587,
  secure: false, // Use TLS
  auth: {
    user: SMTP_USER,
    pass: SMTP_PASSWORD,
  },
});

const mailOptions = {
  from: "noreply@offerbeez.in",
  to: "noreply@offerbeez.in",
  subject: "Test Email from nodemailer",
  html: "<p>yo yo yo.</p>",
};

// Send email
transporter.sendMail(mailOptions, (error, info) => {
  if (error) {
    return console.error("Error sending email:", error);
  }
  console.log("Email sent successfully! Message ID:", info.messageId);
});
