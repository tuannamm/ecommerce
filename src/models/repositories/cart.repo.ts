import { Types } from 'mongoose';
import { cart } from '../cart.model';

export const findCartById = async (cartId: string) => {
    return await cart.findOne({ _id: new Types.ObjectId(cartId) });
};
