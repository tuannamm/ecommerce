import { Types } from 'mongoose';
import { product } from '../product.model';
import { selectData, unSelectData } from '../../utils';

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

// public reads: isPublished is fixed here so drafts can never leak
export interface ProductFilterInterface {
    product_type?: string;
    product_shop?: string;
    isPublished?: boolean;
}

interface FindAllProductsInterface {
    limit: number;
    sort: string;
    page: number;
    filter: ProductFilterInterface;
    select: string[];
}

export const findAllProducts = async ({
    limit,
    sort,
    page,
    filter,
    select,
}: FindAllProductsInterface) => {
    const skip = (page - 1) * limit;
    const sortBy: Record<string, 1 | -1> = sort === 'ctime' ? { _id: -1 } : { _id: 1 };
    const products = await product
        .find(filter)
        .sort(sortBy)
        .skip(skip)
        .limit(limit)
        .select(selectData(select))
        .lean();

    return products;
};

// public read: isPublished is fixed here so drafts can never leak
export const findOneProduct = async ({
    product_id,
    unSelect,
}: {
    product_id: string;
    unSelect: string[];
}) => {
    return await product
        .findOne({ _id: product_id, isPublished: true })
        .select(unSelectData(unSelect))
        .lean()
        .exec();
};
