import express from 'express';
import { asyncHandler, authentication } from '../../auth';
import { ProductController } from '../../controllers';

const router = express.Router();

router.use(authentication);

router.post('', asyncHandler(ProductController.createProduct));

export default router;
