import express from 'express';
import {
  getCartPricing,
  createOrderPaymentIntent,
  getPaymentConfig,
  createRazorpayPaymentOrder,
  createOrder,
  getMyOrders,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
  requestOrderCancellation,
  reviewOrderCancellation,
  getSalesAnalytics,
} from '../controllers/orderController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/pricing', getCartPricing); // public — cart drawer preview, no auth required

router.use(protect);

router.get('/payment-config', getPaymentConfig);
router.post('/create-payment-intent', createOrderPaymentIntent);
router.post('/create-razorpay-order', createRazorpayPaymentOrder);
router.post('/', createOrder);
router.get('/my', getMyOrders);
router.post('/:id/cancellation', requestOrderCancellation);

router.get('/analytics/summary', authorize('admin'), getSalesAnalytics);
router.get('/', authorize('admin'), getAllOrders);
router.get('/:id', getOrderById);
router.put('/:id/status', authorize('admin'), updateOrderStatus);
router.put('/:id/cancellation-review', authorize('admin'), reviewOrderCancellation);

export default router;
