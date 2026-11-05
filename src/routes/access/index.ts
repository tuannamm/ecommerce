import express from 'express';
import { AccessController } from '../../controllers';
import { asyncHandler } from '../../auth';

const router = express.Router();

router.post('/shop/signup', asyncHandler(AccessController.signup));

export default router;
