'use strict';

import { model, Schema } from 'mongoose';

const DOCUMENT_NAME = 'Inventory';
const COLLECTION_NAME = 'inventories';

const inventorySchema = new Schema(
    {
        inven_productId: { type: Schema.Types.ObjectId, ref: 'Product' },
        inven_location: { type: String, default: 'unKnow' },
        inven_stock: { type: Number, required: true },
        inven_shopId: { type: Schema.Types.ObjectId, ref: 'shop' },
        // each item: { cartId, quantity, createdOn }
        inven_reservations: { type: Array, default: [] },
    },
    {
        timestamps: true,
        collection: COLLECTION_NAME,
    },
);

export const inventory = model(DOCUMENT_NAME, inventorySchema);
