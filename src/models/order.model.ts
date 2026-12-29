'use strict';

import { model, Schema } from 'mongoose';

const DOCUMENT_NAME = 'Order';
const COLLECTION_NAME = 'orders';

const orderSchema = new Schema(
    {
        order_userId: { type: Schema.Types.ObjectId, ref: 'shop', required: true },
        // { totalPrice, feeShip, totalDiscount, totalCheckout }
        order_checkout: { type: Schema.Types.Mixed, required: true },
        order_shipping: { type: Schema.Types.Mixed, default: {} },
        // only the method: card data must never be stored here
        order_payment: { method: String },
        // shop_order_ids_new of checkoutReview
        order_products: { type: Array, required: true },
        order_status: {
            type: String,
            enum: ['pending', 'confirmed', 'shipped', 'cancelled', 'delivered'],
            default: 'pending',
        },
    },
    {
        timestamps: true,
        collection: COLLECTION_NAME,
    },
);

export const order = model(DOCUMENT_NAME, orderSchema);
