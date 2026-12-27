'use strict';

import { model, Schema } from 'mongoose';

const DOCUMENT_NAME = 'Discount';
const COLLECTION_NAME = 'discounts';

const discountSchema = new Schema(
    {
        discount_name: { type: String, required: true },
        discount_description: { type: String, required: true },
        discount_type: {
            type: String,
            default: 'fixed_amount',
            enum: ['fixed_amount', 'percentage'],
        },
        // an amount of money (10000) or a percentage (10), depending on discount_type
        discount_value: { type: Number, required: true },
        discount_code: { type: String, required: true },
        discount_max_value: { type: Number },
        discount_start_date: { type: Date, required: true },
        discount_end_date: { type: Date, required: true },
        // how many times the discount can be used in total
        discount_max_uses: { type: Number, required: true },
        // how many times it has been used so far
        discount_uses_count: { type: Number, required: true },
        // who has used it
        discount_users_used: { type: Array, default: [] },
        discount_max_uses_per_user: { type: Number, required: true },
        discount_min_order_value: { type: Number, required: true },
        discount_shopId: { type: Schema.Types.ObjectId, ref: 'shop' },
        discount_is_active: { type: Boolean, default: true },
        discount_applies_to: { type: String, required: true, enum: ['all', 'specific'] },
        // products it applies to when discount_applies_to is 'specific'
        discount_product_ids: { type: Array, default: [] },
    },
    {
        timestamps: true,
        collection: COLLECTION_NAME,
    },
);

discountSchema.index({ discount_shopId: 1, discount_code: 1 });

export const discount = model(DOCUMENT_NAME, discountSchema);
