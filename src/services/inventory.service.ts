import { Types } from 'mongoose';
import { BadRequestError } from '../core/error.response';
import { getProductById, inventory } from '../models';

export class InventoryService {
    static async addStockToInventory({
        stock,
        productId,
        shopId,
        location,
    }: {
        stock: number;
        productId: string;
        shopId: string;
        location?: string;
    }) {
        if (!Types.ObjectId.isValid(productId)) throw new BadRequestError('Invalid product id');
        if (!Number.isInteger(stock) || stock < 1) throw new BadRequestError('Invalid stock');
        if (location !== undefined && typeof location !== 'string') {
            throw new BadRequestError('Invalid location');
        }

        const product = await getProductById(productId);
        // another shop's product is reported the same way
        if (!product || String(product.product_shop) !== shopId) {
            throw new BadRequestError('The product does not exist!');
        }

        return await inventory.findOneAndUpdate(
            { inven_shopId: shopId, inven_productId: productId },
            {
                $inc: { inven_stock: stock },
                // left out: keeps the current location, or the schema default for a new record
                ...(location && { $set: { inven_location: location } }),
            },
            { upsert: true, returnDocument: 'after' },
        );
    }
}
