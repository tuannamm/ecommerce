import express from 'express';
import { asyncHandler, authentication } from '../../auth';
import { InventoryController } from '../../controllers';

const router = express.Router();

router.use(authentication);

router.post('', asyncHandler(InventoryController.addStockToInventory));

export default router;
