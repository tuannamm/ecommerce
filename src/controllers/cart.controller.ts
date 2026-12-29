import { NextFunction, Request, Response } from 'express';

import { SuccessResponse } from '../core/success.response';
import { CartService } from '../services';

export class CartController {
    static addToCart = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Add to cart success!',
            metadata: await CartService.addToCart({
                userId: req.user!.userId,
                product: req.body ?? {},
            }),
        }).send(res);
    };

    static getUserCart = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Get cart success!',
            metadata: await CartService.getUserCart({ userId: req.user!.userId }),
        }).send(res);
    };

    static updateCart = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Update cart success!',
            metadata: await CartService.addToCartV2({
                userId: req.user!.userId,
                shop_order_ids: req.body?.shop_order_ids,
            }),
        }).send(res);
    };

    static deleteUserCart = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Delete product from cart success!',
            metadata: await CartService.deleteUserCart({
                userId: req.user!.userId,
                productId: String(req.params.productId),
            }),
        }).send(res);
    };
}
