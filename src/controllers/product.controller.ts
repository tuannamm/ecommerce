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

    static updateProduct = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Update Product success!',
            metadata: await ProductService.updateProduct(
                req.body.product_type,
                String(req.params.productId),
                {
                    ...req.body,
                    product_shop: req.user!.userId,
                },
            ),
        }).send(res);
    };

    static publishProductByShop = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Publish Product success!',
            metadata: await ProductService.publishProductByShop({
                product_shop: req.user!.userId,
                product_id: String(req.params.id),
            }),
        }).send(res);
    };

    static unPublishProductByShop = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Unpublish Product success!',
            metadata: await ProductService.unPublishProductByShop({
                product_shop: req.user!.userId,
                product_id: String(req.params.id),
            }),
        }).send(res);
    };

    // QUERY //
    static findAllProducts = async (req: Request, res: Response, next: NextFunction) => {
        const { limit, page, sort, product_type, product_shop } = req.query;
        new SuccessResponse({
            message: 'Get list Product success!',
            metadata: await ProductService.findAllProducts({
                limit: limit === undefined ? undefined : Number(limit),
                page: page === undefined ? undefined : Number(page),
                sort: sort === undefined ? undefined : String(sort),
                product_type: product_type === undefined ? undefined : String(product_type),
                product_shop: product_shop === undefined ? undefined : String(product_shop),
            }),
        }).send(res);
    };

    static findOneProduct = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Get Product success!',
            metadata: await ProductService.findOneProduct({ product_id: String(req.params.id) }),
        }).send(res);
    };

    static searchProducts = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Search Product success!',
            metadata: await ProductService.searchProducts({
                keySearch: String(req.params.keySearch ?? ''),
            }),
        }).send(res);
    };

    static getAllDraftsForShop = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Get list Draft success!',
            metadata: await ProductService.findAllDraftProducts({
                product_shop: req.user!.userId,
            }),
        }).send(res);
    };

    static getAllPublishedForShop = async (req: Request, res: Response, next: NextFunction) => {
        new SuccessResponse({
            message: 'Get list Published success!',
            metadata: await ProductService.findAllPublishedProducts({
                product_shop: req.user!.userId,
            }),
        }).send(res);
    };
}
