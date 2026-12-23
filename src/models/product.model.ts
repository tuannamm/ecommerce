'use strict';

import { model, Schema } from 'mongoose';

const DOCUMENT_NAME = 'Product';
const COLLECTION_NAME = 'products';

const productSchema = new Schema(
    {
        product_name: { type: String, required: true },
        product_thumb: { type: String, required: true },
        product_description: String,
        product_price: { type: Number, required: true },
        product_quantity: { type: Number, required: true },
        product_type: {
            type: String,
            required: true,
            enum: ['Electronics', 'Clothing', 'Furniture'],
        },
        product_shop: { type: Schema.Types.ObjectId, ref: 'User' },
        product_attributes: { type: Schema.Types.Mixed, required: true },
    },
    {
        collection: COLLECTION_NAME,
        timestamps: true,
    },
);

// define the product type = clothing
const clothingSchema = new Schema(
    {
        brand: { type: String, require: true },
        size: String,
        material: String,
    },
    {
        collection: 'clothes',
        timestamps: true,
    },
);

// define the product type = electronic

const electronicSchema = new Schema(
    {
        brand: { type: String, require: true },
        model: String,
        color: String,
    },
    {
        collection: 'electronics',
        timestamps: true,
    },
);

const furnitureSchema = new Schema(
    {
        brand: { type: String, required: true },
        size: String,
        material: String,
        product_shop: { type: Schema.Types.ObjectId, ref: 'shop' },
    },
    {
        collection: 'furnitures',
        timestamps: true,
    },
);

export const product = model(DOCUMENT_NAME, productSchema);
export const electronic = model('Electronics', electronicSchema);
export const clothing = model('Clothing', clothingSchema);
export const furniture = model('Furniture', furnitureSchema);
