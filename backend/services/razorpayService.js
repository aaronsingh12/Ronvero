import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import ApiError from '../utils/ApiError.js';

let razorpayClient;

const getRazorpay = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new ApiError('Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env', 503);
  }
  if (!razorpayClient) razorpayClient = new Razorpay({ key_id: keyId, key_secret: keySecret });
  return razorpayClient;
};

export const getRazorpayConfig = () => {
  const enabled = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  return { enabled, keyId: enabled ? process.env.RAZORPAY_KEY_ID : null };
};

export const createRazorpayOrder = (options) => getRazorpay().orders.create(options);

export const fetchRazorpayOrder = (orderId) => getRazorpay().orders.fetch(orderId);

export const fetchRazorpayPayment = (paymentId) => getRazorpay().payments.fetch(paymentId);

export const verifyRazorpayPaymentSignature = (orderId, paymentId, signature) => {
  const { key_secret: keySecret } = getRazorpay();
  const expected = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest();
  const received = Buffer.from(signature, 'hex');
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
};
