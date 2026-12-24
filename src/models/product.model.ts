'use strict';

import { model, Schema } from 'mongoose';

import slugify from 'slugify';

const DOCUMENT_NAME = 'Product';
const COLLECTION_NAME = 'products';

const productSchema = new Schema(
    {
        product_name: { type: String, required: true },
        product_thumb: { type: String, required: true },
        product_description: String,
        product_slug: String,
        product_price: { type: Number, required: true },
        product_quantity: { type: Number, required: true },
        product_type: {
            type: String,
            required: true,
            enum: ['Electronics', 'Clothing', 'Furniture'],
        },
        product_shop: { type: Schema.Types.ObjectId, ref: 'shop' },
        product_attributes: { type: Schema.Types.Mixed, required: true },
        // more
        product_ratingsAverage: {
            type: Number,
            default: 4.5,
            min: [1, 'Rating must be above 1.0'],
            max: [5, 'Rating must be above 5.0'],
            set: (val: number) => Math.round(val * 10) / 10,
        },
        product_variations: { type: Array, default: [] },
        isDraft: { type: Boolean, default: true, index: true, select: false },
        isPublished: { type: Boolean, default: false, index: true, select: false },
    },
    {
        collection: COLLECTION_NAME,
        timestamps: true,
    },
);

// document middleware: runs before .save() and .create()
productSchema.pre('save', function () {
    this.product_slug = slugify(this.product_name, { lower: true });
});

// findByIdAndUpdate skips the save hook, so keep the slug in sync here too
productSchema.pre('findOneAndUpdate', function () {
    const name = this.get('product_name');
    if (name) this.set('product_slug', slugify(String(name), { lower: true }));
});

productSchema.index({ product_name: 'text', product_description: 'text' });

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
