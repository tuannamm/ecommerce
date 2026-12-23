import { Types } from 'mongoose';
import { clothing, electronic, product } from '../models/product.model';
import { BadRequestError } from '../core/error.response';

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

// define factory class to create product
export class ProductFactory {
    /*
    type: 'Clothing',
    payload
  */
    static async createProduct(type: string, payload: any) {
        switch (type) {
            case 'Electronics':
                return new Electronics(payload).createProduct();
            case 'Clothing':
                return new Clothing(payload).createProduct();
            default:
                throw new BadRequestError(`Invalid Product Types ${type}`);
        }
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
        return await product.create({ _id: productId, ...this });
    }
}
// Define sub-class for different product types Clothing
class Clothing extends Product {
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
    async createProduct() {
        const newElectronic = await electronic.create(this.product_attributes);
        if (!newElectronic) throw new BadRequestError('create new Electronics error');

        const newProduct = await super.createProduct(newElectronic._id);
        if (!newProduct) throw new BadRequestError('create new Product error');

        return newProduct;
    }
}
