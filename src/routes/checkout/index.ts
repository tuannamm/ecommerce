import express from 'express';
import { asyncHandler, authentication } from '../../auth';
import { CheckoutController } from '../../controllers';

const router = express.Router();

router.use(authentication);

router.post('/review', asyncHandler(CheckoutController.checkoutReview));
router.post('/order', asyncHandler(CheckoutController.orderByUser));

export default router;
