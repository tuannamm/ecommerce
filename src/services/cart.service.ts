import { Types } from 'mongoose';
import { BadRequestError, ConflictRequestError } from '../core/error.response';
import { cart, findOneProduct, getProductById } from '../models';

interface CartProduct {
    productId: Types.ObjectId;
    shopId?: Types.ObjectId | null;
    quantity: number;
    name: string;
    price: number;
}

interface ShopOrder {
    shopId: string;
    item_products: { productId: string; quantity: number; old_quantity: number }[];
}

export class CartService {
    static async createUserCart({ userId, product }: { userId: string; product: CartProduct }) {
        return await cart.findOneAndUpdate(
            { cart_userId: userId, cart_state: 'active' },
            { $addToSet: { cart_products: product }, $inc: { cart_count_product: 1 } },
            { upsert: true, returnDocument: 'after' },
        );
    }

    // adds quantity (negative to lower it) to a product already in the active cart
    // null if it is not there, or if oldQuantity is given and no longer matches
    static async updateUserCart({
        userId,
        productId,
        quantity,
        oldQuantity,
    }: {
        userId: string;
        productId: Types.ObjectId;
        quantity: number;
        oldQuantity?: number;
    }) {
        return await cart.findOneAndUpdate(
            {
                cart_userId: userId,
                cart_state: 'active',
                cart_products: {
                    $elemMatch: {
                        productId,
                        ...(oldQuantity !== undefined && { quantity: oldQuantity }),
                    },
                },
            },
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

    // sets a cart product to a new quantity; 0 removes it
    // shortcut: only the first product of the first shop is handled, loop when the client sends several
    static async addToCartV2({
        userId,
        shop_order_ids,
    }: {
        userId: string;
        shop_order_ids: ShopOrder[];
    }) {
        const shopOrder = shop_order_ids?.[0];
        const item = shopOrder?.item_products?.[0];
        if (!item) throw new BadRequestError('Invalid shop_order_ids');

        const { productId, quantity, old_quantity } = item;
        if (!Types.ObjectId.isValid(productId)) throw new BadRequestError('Invalid product id');
        if (
            !Number.isInteger(quantity) ||
            quantity < 0 ||
            !Number.isInteger(old_quantity) ||
            old_quantity < 1
        ) {
            throw new BadRequestError('Invalid product quantity');
        }

        const foundProduct = await getProductById(productId);
        if (!foundProduct) throw new BadRequestError('Product not found');
        if (String(foundProduct.product_shop) !== shopOrder.shopId) {
            throw new BadRequestError('Product does not belong to the shop');
        }

        if (quantity === 0) return await CartService.deleteUserCart({ userId, productId });

        const updatedCart = await CartService.updateUserCart({
            userId,
            productId: foundProduct._id,
            quantity: quantity - old_quantity,
            oldQuantity: old_quantity,
        });
        if (!updatedCart) {
            throw new ConflictRequestError('Product is not in the cart or its quantity has changed');
        }

        return updatedCart;
    }

    // null when the user has no active cart yet
    static async getUserCart({ userId }: { userId: string }) {
        return await cart.findOne({ cart_userId: userId, cart_state: 'active' }).lean();
    }

    // removes one product from the active cart, whatever its quantity
    static async deleteUserCart({ userId, productId }: { userId: string; productId: string }) {
        if (!Types.ObjectId.isValid(productId)) throw new BadRequestError('Invalid product id');

        // cart_products is untyped, so mongoose does not cast the id
        const id = new Types.ObjectId(productId);
        const updatedCart = await cart.findOneAndUpdate(
            { cart_userId: userId, cart_state: 'active', 'cart_products.productId': id },
            { $pull: { cart_products: { productId: id } }, $inc: { cart_count_product: -1 } },
            { returnDocument: 'after' },
        );
        if (!updatedCart) throw new BadRequestError('Product is not in the cart');

        return updatedCart;
    }
}
