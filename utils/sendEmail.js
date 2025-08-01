const nodemailer = require("nodemailer");


const sendEmail = async (to, subject, text, html) => {
  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    
    if (!html && text) {
      html = text.replace(/\n/g, "<br>");
      html = `<div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #055E68; padding: 20px; text-align: center;">
          <h1 style="color: white; margin: 0;">FairCircle</h1>
        </div>
        <div style="padding: 20px; border: 1px solid #ddd; border-top: none;">
          ${html}
        </div>
        <div style="text-align: center; padding: 10px; font-size: 12px; color: #777;">
          &copy; ${new Date().getFullYear()} FairCircle. All rights reserved.
        </div>
      </div>`;
    }

    await transporter.sendMail({
      from: `"FairCircle" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      text,
      html: html || undefined,
    });

    console.log(`Email sent to ${to}`);
  } catch (error) {
    console.error("Error sending email:", error);
    throw new Error("Failed to send email");
  }
};

module.exports = sendEmail;
