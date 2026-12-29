import { NextFunction, Request, Response } from 'express';

import { SuccessResponse } from '../core/success.response';
import { InventoryService } from '../services';

export class InventoryController {
    static addStockToInventory = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Add stock to inventory success!',
            metadata: await InventoryService.addStockToInventory({
                stock: req.body?.stock,
                productId: req.body?.productId,
                location: req.body?.location,
                // owner comes from the verified token
                shopId: req.user!.userId,
            }),
        }).send(res);
    };
}
