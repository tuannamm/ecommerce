import { ClientSession, Types } from 'mongoose';
import { cart } from '../cart.model';

export const findCartById = async (cartId: string) => {
    return await cart.findOne({ _id: new Types.ObjectId(cartId) });
};

// modifiedCount is 0 when the cart is no longer active or the product is not in it
export const removeProductFromCart = async ({
    cartId,
    productId,
    session,
}: {
    cartId: string;
    productId: string;
    session?: ClientSession;
}) => {
    const id = new Types.ObjectId(productId);
    return await cart.updateOne(
        {
            _id: new Types.ObjectId(cartId),
            cart_state: 'active',
            'cart_products.productId': id,
        },
        { $pull: { cart_products: { productId: id } }, $inc: { cart_count_product: -1 } },
        { session },
    );
};
