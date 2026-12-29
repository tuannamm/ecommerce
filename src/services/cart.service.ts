import { Types } from 'mongoose';
import { BadRequestError } from '../core/error.response';
import { cart, findOneProduct } from '../models';

interface CartProduct {
    productId: Types.ObjectId;
    shopId?: Types.ObjectId | null;
    quantity: number;
    name: string;
    price: number;
}

export class CartService {
    static async createUserCart({ userId, product }: { userId: string; product: CartProduct }) {
        return await cart.findOneAndUpdate(
            { cart_userId: userId, cart_state: 'active' },
            { $addToSet: { cart_products: product }, $inc: { cart_count_product: 1 } },
            { upsert: true, returnDocument: 'after' },
        );
    }

    // raises the quantity of a product already in the active cart; null if it is not there
    static async updateUserCart({
        userId,
        productId,
        quantity,
    }: {
        userId: string;
        productId: Types.ObjectId;
        quantity: number;
    }) {
        return await cart.findOneAndUpdate(
            { cart_userId: userId, cart_state: 'active', 'cart_products.productId': productId },
            { $inc: { 'cart_products.$.quantity': quantity } },
            { returnDocument: 'after' },
        );
    }

    static async addToCart({
        userId,
        product,
    }: {
        userId: string;
        product: { productId: string; quantity: number };
    }) {
        const { productId, quantity } = product;
        if (!Types.ObjectId.isValid(productId)) throw new BadRequestError('Invalid product id');
        if (!Number.isInteger(quantity) || quantity < 1) {
            throw new BadRequestError('Invalid product quantity');
        }

        // name, price and shop come from the DB, never from the client
        const foundProduct = await findOneProduct({ product_id: productId, unSelect: ['__v'] });
        if (!foundProduct) throw new BadRequestError('Product not found');

        const updatedCart = await CartService.updateUserCart({
            userId,
            productId: foundProduct._id,
            quantity,
        });
        if (updatedCart) return updatedCart;

        return await CartService.createUserCart({
            userId,
            product: {
                productId: foundProduct._id,
                shopId: foundProduct.product_shop,
                quantity,
                name: foundProduct.product_name,
                price: foundProduct.product_price,
            },
        });
    }
}
