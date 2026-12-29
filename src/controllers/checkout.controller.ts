import { NextFunction, Request, Response } from 'express';

import { SuccessResponse } from '../core/success.response';
import { CheckoutService } from '../services';

export class CheckoutController {
    static checkoutReview = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Checkout review success!',
            metadata: await CheckoutService.checkoutReview({
                cartId: req.body?.cartId,
                shop_order_ids: req.body?.shop_order_ids,
                userId: req.user!.userId,
            }),
        }).send(res);
    };

    static orderByUser = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Order success!',
            metadata: await CheckoutService.orderByUser({
                cartId: req.body?.cartId,
                shop_order_ids: req.body?.shop_order_ids,
                user_address: req.body?.user_address,
                user_payment: req.body?.user_payment,
                userId: req.user!.userId,
            }),
        }).send(res);
    };
}
