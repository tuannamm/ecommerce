import express from 'express';
import { asyncHandler, authentication } from '../../auth';
import { CartController } from '../../controllers';

const router = express.Router();

router.use(authentication);

router.get('', asyncHandler(CartController.getUserCart));
router.post('', asyncHandler(CartController.addToCart));
router.post('/update', asyncHandler(CartController.updateCart));
router.delete('/:productId', asyncHandler(CartController.deleteUserCart));

export default router;
