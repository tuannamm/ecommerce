import { Types } from 'mongoose';
import { product } from '../product.model';

export interface QueryInterface {
    product_shop: string;
    isDraft?: boolean;
    isPublished?: boolean;
}

export interface FindAllDraftsInterface {
    query: QueryInterface;
    limit: number;
    skip: number;
}

const queryProducts = async ({ query, limit, skip }: FindAllDraftsInterface) => {
    return await product
        .find(query)
        .populate('product_shop', 'name email -_id')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec();
};

export const findAllDraftProducts = (params: FindAllDraftsInterface) => queryProducts(params);

export const findAllPublishedProducts = (params: FindAllDraftsInterface) => queryProducts(params);

const setPublishState = async (product_shop: string, product_id: string, isPublish: boolean) => {
    return await product.findOneAndUpdate(
        {
            product_shop: new Types.ObjectId(product_shop),
            _id: new Types.ObjectId(product_id),
        },
        { isDraft: !isPublish, isPublished: isPublish },
        { returnDocument: 'after' },
    );
};

interface ShopProductInterface {
    product_shop: string;
    product_id: string;
}

export const publishProductByShop = ({ product_shop, product_id }: ShopProductInterface) =>
    setPublishState(product_shop, product_id, true);

export const unPublishProductByShop = ({ product_shop, product_id }: ShopProductInterface) =>
    setPublishState(product_shop, product_id, false);

export const searchProductByUser = async ({ keySearch }: { keySearch: string }) => {
    return await product
        .find(
            { $text: { $search: keySearch }, isPublished: true },
            { score: { $meta: 'textScore' } },
        )
        .sort({ score: { $meta: 'textScore' } })
        .limit(50)
        .lean()
        .exec();
};
