import nodemailer from 'nodemailer';
import { logger } from './lib/logger.js';

let transporter;
const getTransporter = () =>
  (transporter ??= nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  }));

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Never throws: a failed email must not undo a delivery. */
export async function sendDeliveryConfirmation(toEmail, trackingNumber, receiverName) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return;
  try {
    await getTransporter().sendMail({
      from: `"F&P Courier" <${process.env.EMAIL_USER}>`,
      to: toEmail,
      subject: `Your shipment ${trackingNumber} has been delivered`,
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6;">
          <h2 style="color: #b03503;">Shipment delivered</h2>
          <p>Hello,</p>
          <p>Your shipment <strong>${escapeHtml(trackingNumber)}</strong> was delivered to <strong>${escapeHtml(receiverName)}</strong>.</p>
          <p>Thank you for trusting F&amp;P Courier!</p>
          <p><em>The Heart of Secure Deliveries</em></p>
        </div>`,
    });
  } catch (error) {
    logger.error('delivery email failed', { trackingNumber, error });
  }
}
