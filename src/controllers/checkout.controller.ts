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
}
