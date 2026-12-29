'use strict';

import { model, Schema } from 'mongoose';

const DOCUMENT_NAME = 'Cart';
const COLLECTION_NAME = 'carts';

const cartSchema = new Schema(
    {
        cart_state: {
            type: String,
            required: true,
            enum: ['active', 'completed', 'failed', 'pending'],
            default: 'active',
        },
        // each item: { productId, shopId, quantity, name, price }
        cart_products: { type: Array, required: true, default: [] },
        cart_count_product: { type: Number, default: 0 },
        cart_userId: { type: Schema.Types.ObjectId, ref: 'shop', required: true },
    },
    {
        collection: COLLECTION_NAME,
        timestamps: {
            createdAt: 'createdOn',
            updatedAt: 'updatedOn',
        } as const, // without it the inferred document type loses every field
    },
);

export const cart = model(DOCUMENT_NAME, cartSchema);
