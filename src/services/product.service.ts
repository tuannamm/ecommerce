import _ from 'lodash';
import { Model, Types } from 'mongoose';
import { clothing, electronic, furniture, product } from '../models/product.model';
import { BadRequestError } from '../core/error.response';
import { removeUndefinedObject, updateNestedObjectParser } from '../utils';
import {
    findAllDraftProducts,
    findAllPublishedProducts,
    publishProductByShop,
    unPublishProductByShop,
    searchProductByUser,
    findAllProducts,
    findOneProduct,
    updateProductById,
    insertInventory,
    QueryInterface,
    ProductFilterInterface,
} from '../models';

interface ProductData {
    product_name: string;
    product_thumb: string;
    product_description?: string;
    product_price: number;
    product_quantity: number;
    product_type: 'Electronics' | 'Clothing' | 'Furniture';
    product_shop: Types.ObjectId;
    product_attributes: Record<string, unknown>;
}

type ProductClass = {
    new (data: ProductData): {
        createProduct(): Promise<object>;
        updateProduct(productId: string): Promise<object | null>;
    };
    // child collection holding this type's product_attributes, same _id as the product
    attributeModel: Model<any>;
};

// type, owner, rating and publish state cannot be changed through update
const UPDATABLE_FIELDS = [
    'product_name',
    'product_thumb',
    'product_description',
    'product_price',
    'product_quantity',
] as const;
const PROTECTED_ATTRIBUTES = ['_id', '__v', 'createdAt', 'updatedAt', 'product_shop'];

interface FindAllDraftsForShopInterface {
    product_shop: QueryInterface['product_shop'];
    limit?: number;
    skip?: number;
}

// define factory class to create product
export class ProductFactory {
    private static productRegistry = new Map<string, ProductClass>();

    static registerProductType(type: ProductData['product_type'], classRef: ProductClass) {
        ProductFactory.productRegistry.set(type, classRef);
    }

    static async createProduct(type: string, payload: ProductData) {
        const ProductClass = ProductFactory.productRegistry.get(type);
        if (!ProductClass) throw new BadRequestError(`Invalid Product Types ${type}`);
        return new ProductClass(payload).createProduct();

        // version 1
        // switch (type) {
        //     case 'Electronics':
        //         return new Electronics(payload).createProduct();
        //     case 'Clothing':
        //         return new Clothing(payload).createProduct();
        //     default:
        //         throw new BadRequestError(`Invalid Product Types ${type}`);
        // }
    }

    // partial update: fields that are missing or null are left as they are
    static async updateProduct(type: string, productId: string, payload: ProductData) {
        const ProductClass = ProductFactory.productRegistry.get(type);
        if (!ProductClass) throw new BadRequestError(`Invalid Product Types ${type}`);
        if (!Types.ObjectId.isValid(productId)) throw new BadRequestError('Invalid product id');

        // no match: no such product, another shop's product, or a different type
        const owned = await product.exists({
            _id: productId,
            product_shop: payload.product_shop,
            product_type: type,
        });
        if (!owned) throw new BadRequestError('Product not found');

        return new ProductClass(payload).updateProduct(productId);
    }

    static async findAllDraftProducts({
        product_shop,
        limit = 50,
        skip = 0,
    }: FindAllDraftsForShopInterface) {
        const query = { product_shop, isDraft: true };
        return await findAllDraftProducts({ query, limit, skip });
    }

    static async findAllPublishedProducts({
        product_shop,
        limit = 50,
        skip = 0,
    }: FindAllDraftsForShopInterface) {
        const query = { product_shop, isPublished: true };
        return await findAllPublishedProducts({ query, limit, skip });
    }

    static async findAllProducts({
        limit = 50,
        page = 1,
        sort = 'ctime',
        product_type,
        product_shop,
    }: { limit?: number; page?: number; sort?: string } & ProductFilterInterface) {
        if (!Number.isInteger(page) || page < 1) throw new BadRequestError('Invalid page');
        if (!Number.isInteger(limit) || limit < 1 || limit > 100)
            throw new BadRequestError('Invalid limit');

        const filter: ProductFilterInterface = { isPublished: true };
        if (product_type !== undefined) {
            if (!ProductFactory.productRegistry.has(product_type as ProductData['product_type'])) {
                throw new BadRequestError('Invalid product type');
            }
            filter.product_type = product_type;
        }
        if (product_shop !== undefined) {
            if (!Types.ObjectId.isValid(product_shop)) throw new BadRequestError('Invalid shop id');
            filter.product_shop = product_shop;
        }

        return await findAllProducts({
            limit,
            page,
            sort,
            filter,
            select: ['product_name', 'product_price', 'product_thumb', 'product_slug'],
        });
    }

    static async findOneProduct({ product_id }: { product_id: string }) {
        if (!Types.ObjectId.isValid(product_id)) throw new BadRequestError('Invalid product id');

        const found = await findOneProduct({ product_id, unSelect: ['__v'] });
        if (!found) throw new BadRequestError('Product not found');

        return found;
    }

    static async searchProducts({ keySearch }: { keySearch: string }) {
        return await searchProductByUser({ keySearch });
    }

    static async publishProductByShop({
        product_shop,
        product_id,
    }: {
        product_shop: string;
        product_id: string;
    }) {
        if (!Types.ObjectId.isValid(product_id)) throw new BadRequestError('Invalid product id');

        const published = await publishProductByShop({ product_id, product_shop });
        // null: no such product, or it belongs to another shop
        if (!published) throw new BadRequestError('Product not found');

        return published;
    }

    static async unPublishProductByShop({
        product_shop,
        product_id,
    }: {
        product_shop: string;
        product_id: string;
    }) {
        if (!Types.ObjectId.isValid(product_id)) throw new BadRequestError('Invalid product id');

        const unPublished = await unPublishProductByShop({ product_id, product_shop });
        // null: no such product, or it belongs to another shop
        if (!unPublished) throw new BadRequestError('Product not found');

        return unPublished;
    }
}

// define base product class
class Product {
    product_name: ProductData['product_name'];
    product_thumb: ProductData['product_thumb'];
    product_description: ProductData['product_description'];
    product_price: ProductData['product_price'];
    product_quantity: ProductData['product_quantity'];
    product_type: ProductData['product_type'];
    product_shop: ProductData['product_shop'];
    product_attributes: ProductData['product_attributes'];

    constructor(data: ProductData) {
        this.product_name = data.product_name;
        this.product_thumb = data.product_thumb;
        this.product_description = data.product_description;
        this.product_price = data.product_price;
        this.product_quantity = data.product_quantity;
        this.product_type = data.product_type;
        this.product_shop = data.product_shop;
        this.product_attributes = data.product_attributes;
    }

    // create new product
    async createProduct(productId: Types.ObjectId) {
        const newProduct = await product.create({ _id: productId, ...this });

        if (newProduct) {
            await insertInventory({
                productId: newProduct._id,
                shopId: this.product_shop,
                stock: newProduct.product_quantity,
            });
        }

        return newProduct;
    }

    // update product, shared by every product type
    async updateProduct(productId: string) {
        const { attributeModel } = this.constructor as unknown as ProductClass;
        const attributes = _.omit(
            removeUndefinedObject(
                _.pick(this.product_attributes, Object.keys(attributeModel.schema.paths)),
            ),
            PROTECTED_ATTRIBUTES,
        );

        // shortcut: two writes without a transaction, add a session if they must never drift apart
        if (!_.isEmpty(attributes)) {
            await updateProductById({ productId, bodyUpdate: attributes, model: attributeModel });
        }

        const updatedProduct = await updateProductById({
            productId,
            bodyUpdate: {
                ...removeUndefinedObject(_.pick(this, UPDATABLE_FIELDS)),
                // dotted keys, so attributes that were not sent are kept
                ...updateNestedObjectParser({ product_attributes: attributes }),
            },
            model: product,
        });

        return updatedProduct;
    }
}
// Define sub-class for different product types Clothing
class Clothing extends Product {
    static attributeModel = clothing;

    async createProduct() {
        const newClothing = await clothing.create(this.product_attributes);
        if (!newClothing) throw new BadRequestError('create new Clothing error');

        const newProduct = await super.createProduct(newClothing._id);
        if (!newProduct) throw new BadRequestError('create new Product error');

        return newProduct;
    }
}

// Define sub-class for different product types Electronics
class Electronics extends Product {
    static attributeModel = electronic;

    async createProduct() {
        const newElectronic = await electronic.create(this.product_attributes);
        if (!newElectronic) throw new BadRequestError('create new Electronics error');

        const newProduct = await super.createProduct(newElectronic._id);
        if (!newProduct) throw new BadRequestError('create new Product error');

        return newProduct;
    }
}

// Define sub-class for different product types Furniture
class Furniture extends Product {
    static attributeModel = furniture;

    async createProduct() {
        // product_shop goes last so the client's attributes cannot override it
        const newFurniture = await furniture.create({
            ...this.product_attributes,
            product_shop: this.product_shop,
        });
        if (!newFurniture) throw new BadRequestError('create new Furniture error');

        const newProduct = await super.createProduct(newFurniture._id);
        if (!newProduct) throw new BadRequestError('create new Product error');

        return newProduct;
    }
}

// register after the class declarations: classes are not hoisted
ProductFactory.registerProductType('Electronics', Electronics);
ProductFactory.registerProductType('Clothing', Clothing);
ProductFactory.registerProductType('Furniture', Furniture);
