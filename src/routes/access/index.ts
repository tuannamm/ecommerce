import express from 'express';
import { AccessController } from '../../controllers';
import { asyncHandler, authentication } from '../../auth';

const router = express.Router();

router.post('/shop/signup', asyncHandler(AccessController.signup));
router.post('/shop/login', asyncHandler(AccessController.login));
// public: the access token may already be expired here
router.post('/shop/refresh-token', asyncHandler(AccessController.handlerRefreshToken));

// authentication: routes below require x-client-id + authorization (access token)
router.use(asyncHandler(authentication));
router.post('/shop/logout', asyncHandler(AccessController.logout));

export default router;
