import express from 'express';
import { searchAdminRecords } from '../controllers/adminSearchController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, authorize('admin'));
router.get('/search', searchAdminRecords);

export default router;
