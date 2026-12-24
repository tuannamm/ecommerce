import { NextFunction, Request, Response } from 'express';

import { SuccessResponse } from '../core/success.response';
import { ProductFactory as ProductService } from '../services';

export class ProductController {
    static createProduct = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Create new Product success!',
            metadata: await ProductService.createProduct(req.body.product_type, {
                ...req.body,
                // owner comes from the verified token, never from the client
                product_shop: req.user!.userId,
            }),
        }).send(res);
    };

    // QUERY //
    static getAllDraftsForShop = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Get list Draft success!',
            metadata: await ProductService.findAllDraftsForShop({
                product_shop: req.user!.userId,
            }),
        }).send(res);
    };
}
