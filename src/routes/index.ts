import express from 'express';
import accessRouter from './access';
import product from './product';
import { checkAuth, permission } from '../auth';

const router = express.Router();

// check api key
router.use(checkAuth);
// check permission
router.use(permission('0000'));

// before accessRouter, whose authentication would otherwise also run for product routes
router.use('/v1/api/product', product);
router.use('/v1/api', accessRouter);

router.get('/', (req, res) => {
    return res.status(200).json({
        message: 'Hello world',
    });
});

export default router;
