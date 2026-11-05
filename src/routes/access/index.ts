import express from 'express';
import { AccessController } from '../../controllers';
import { asyncHandler } from '../../auth';

const router = express.Router();

router.post('/shop/signup', asyncHandler(AccessController.signup));
router.post('/shop/login', asyncHandler(AccessController.login));

export default router;
