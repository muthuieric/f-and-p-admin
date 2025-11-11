import nodemailer from 'nodemailer';

// Create a "transporter" - the service that will send the email
// It reads the credentials from your .env file
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Create a function to send the delivery confirmation
export async function sendDeliveryConfirmation(toEmail, trackingNumber, receiverName) {
  const mailOptions = {
    from: `"F&P Courier" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: `Your Shipment ${trackingNumber} has been Delivered!`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6;">
        <h2 style="color: #2563eb;">Shipment Delivered!</h2>
        <p>Hello,</p>
        <p>This is a confirmation that your shipment with tracking number <strong>${trackingNumber}</strong> has been successfully delivered to <strong>${receiverName}</strong>.</p>
        <p>Thank you for trusting F&P Courier!</p>
        <p><em>The Heart of Secure Deliveries</em></p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Delivery confirmation sent to: ${toEmail}`);
  } catch (error) {
    console.error(`Failed to send email to ${toEmail}:`, error);
    // We don't stop the whole request if the email fails, just log it.
  }
}