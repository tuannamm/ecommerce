import express from 'express';
import { asyncHandler, authentication } from '../../auth';
import { DiscountController } from '../../controllers';

const router = express.Router();

// public: must stay above authentication
router.get('/products', asyncHandler(DiscountController.getAllDiscountCodesWithProduct));

router.use(authentication);

router.post('/amount', asyncHandler(DiscountController.getDiscountAmount));
router.post('', asyncHandler(DiscountController.createDiscountCode));
router.get('', asyncHandler(DiscountController.getAllDiscountCodesByShop));
router.delete('/:code', asyncHandler(DiscountController.deleteDiscountCode));

export default router;
