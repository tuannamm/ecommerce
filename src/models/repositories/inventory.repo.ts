import { ClientSession, Types } from 'mongoose';
import { inventory } from '../inventory.model';

interface InsertInventoryInterface {
    productId: Types.ObjectId;
    shopId: Types.ObjectId;
    stock: number;
    location?: string;
}

// location left out: the schema default applies
export const insertInventory = async ({
    productId,
    shopId,
    stock,
    location,
}: InsertInventoryInterface) => {
    return await inventory.create({
        inven_productId: productId,
        inven_stock: stock,
        inven_location: location,
        inven_shopId: shopId,
    });
};

// modifiedCount is 0 when the stock is too low; checking and lowering it is one atomic step
export const reservationInventory = async ({
    productId,
    quantity,
    cartId,
    session,
}: {
    productId: string;
    quantity: number;
    cartId: string;
    session?: ClientSession;
}) => {
    return await inventory.updateOne(
        { inven_productId: new Types.ObjectId(productId), inven_stock: { $gte: quantity } },
        {
            $inc: { inven_stock: -quantity },
            $push: { inven_reservations: { quantity, cartId, createdOn: new Date() } },
        },
        { session },
    );
};
