import { Error as MongooseError, Model, Types } from 'mongoose';
import { product } from '../product.model';
import { BadRequestError } from '../../core/error.response';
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
    // blank, or only quotes such as "": no search term, so list every published product
    const hasTerm = keySearch.replace(/"/g, '').trim() !== '';

    return await product
        .find(
            { ...(hasTerm && { $text: { $search: keySearch } }), isPublished: true },
            hasTerm ? { score: { $meta: 'textScore' } } : {},
        )
        .sort(hasTerm ? { score: { $meta: 'textScore' } } : { _id: -1 })
        .limit(50)
        .lean()
        .exec();
};

export interface ProductFilterInterface {
    _id?: { $in: Types.ObjectId[] };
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

// does not check the owner: the caller must do that first
export const updateProductById = async ({
    productId,
    bodyUpdate,
    model,
}: {
    productId: string;
    bodyUpdate: Record<string, unknown>;
    model: Model<any>;
}) => {
    try {
        return await model.findByIdAndUpdate(productId, bodyUpdate, {
            returnDocument: 'after',
            runValidators: true,
        });
    } catch (error) {
        if (
            error instanceof MongooseError.ValidationError ||
            error instanceof MongooseError.CastError
        ) {
            throw new BadRequestError(error.message);
        }
        throw error;
    }
};

export const getProductById = (productId: string) => {
    return product.findOne({ _id: new Types.ObjectId(productId) }).lean();
};

export const checkProductByServer = async (products: { productId: string; quantity: number }[]) => {
    return await Promise.all(
        products.map(async ({ productId, quantity }) => {
            const foundProduct = await getProductById(productId);
            if (foundProduct) {
                return { price: foundProduct.product_price, quantity, productId };
            }
        }),
    );
};
