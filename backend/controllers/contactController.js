import asyncHandler from '../middleware/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { sendEmail } from '../services/emailService.js';
import { createAdminNotification } from '../utils/adminNotifications.js';

// @route  POST /api/contact
export const sendContactMessage = asyncHandler(async (req, res) => {
  const { name, email, subject, message } = req.body;
  if (!name || !email || !message) throw new ApiError('Name, email and message are required', 400);

  const customerName = String(name).trim();
  const customerEmail = String(email).trim();
  const customerSubject = String(subject || 'General inquiry').trim();
  const customerMessage = String(message).trim();

  await createAdminNotification({
    type: 'contact',
    title: 'Customer message received',
    message: `From: ${customerName} <${customerEmail}>\nSubject: ${customerSubject}\n\n${customerMessage}`,
    severity: 'info',
    entityType: 'System',
    metadata: { customerName, customerEmail, subject: customerSubject },
  });

  await sendEmail({
    to: process.env.SMTP_USER || 'support@ronvero.com',
    subject: `[Contact] ${customerSubject} — from ${customerName}`,
    html: `<p><strong>From:</strong> ${customerName} (${customerEmail})</p><p>${customerMessage}</p>`,
  });

  res.status(201).json({ success: true, message: 'Your message has been sent — we\u2019ll reply within 1-2 business days.' });
});
