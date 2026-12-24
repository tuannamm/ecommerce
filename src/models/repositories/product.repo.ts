import { product } from '../product.model';

export interface QueryInterface {
    product_shop: string;
    isDraft: boolean;
}

export interface FindAllDraftsInterface {
    query: QueryInterface;
    limit: number;
    skip: number;
}

export const findAllDraftsForShop = async ({ query, limit, skip }: FindAllDraftsInterface) => {
    return await product
        .find(query)
        .populate('product_shop', 'name email -_id')
        .sort({ updateAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec();
};
