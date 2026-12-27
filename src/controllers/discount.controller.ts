import { NextFunction, Request, Response } from 'express';

import { SuccessResponse } from '../core/success.response';
import { DiscountService } from '../services';

const getPaging = ({ limit, page }: Request['query']) => ({
    limit: limit === undefined ? undefined : Number(limit),
    page: page === undefined ? undefined : Number(page),
});

export class DiscountController {
    static createDiscountCode = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Create Discount code success!',
            metadata: await DiscountService.createDiscountCode({
                ...req.body,
                // owner comes from the verified token, and usage always starts empty
                shopId: req.user!.userId,
                uses_count: 0,
                users_used: [],
            }),
        }).send(res);
    };

    static deleteDiscountCode = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Delete Discount code success!',
            metadata: await DiscountService.deleteDiscountCode({
                code: String(req.params.code),
                shopId: req.user!.userId,
            }),
        }).send(res);
    };

    static getDiscountAmount = async (req: Request, res: Response, next: NextFunction) => {
        const { code, shopId, products } = req.body;
        new SuccessResponse({
            message: 'Get Discount amount success!',
            // shortcut: prices come from the client, so this is a preview; checkout must read them from the DB
            metadata: await DiscountService.getDiscountAmount({
                code: String(code),
                shopId: String(shopId),
                userId: req.user!.userId,
                products,
            }),
        }).send(res);
    };

    // QUERY //
    static getAllDiscountCodesByShop = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Get list Discount code success!',
            metadata: await DiscountService.getAllDiscountCodesByShop({
                ...getPaging(req.query),
                shopId: req.user!.userId,
            }),
        }).send(res);
    };

    static getAllDiscountCodesWithProduct = async (
        req: Request,
        res: Response,
        next: NextFunction,
    ) => {
        new SuccessResponse({
            message: 'Get list Product of Discount code success!',
            metadata: await DiscountService.getAllDiscountCodesWithProduct({
                ...getPaging(req.query),
                code: String(req.query.code),
                shopId: String(req.query.shopId),
            }),
        }).send(res);
    };
}
