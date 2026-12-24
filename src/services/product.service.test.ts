// run: node -r ts-node/register --test src/services/product.service.test.ts
import assert from 'node:assert';
import { test } from 'node:test';
import { Types } from 'mongoose';

import { clothing, product } from '../models/product.model';
import { updateNestedObjectParser } from '../utils';
import { ProductFactory } from './product.service';

test('update checks the owner and writes only allowed fields', async () => {
    const id = new Types.ObjectId().toString();
    const shop = new Types.ObjectId().toString();
    const writes: any = {};
    // in-memory stand-ins for the DB calls
    (product as any).exists = async (filter: any) => (filter.product_shop === shop ? {} : null);
    (clothing as any).findByIdAndUpdate = async (_id: string, body: any) => (writes.child = body);
    (product as any).findByIdAndUpdate = async (_id: string, body: any) => (writes.product = body);

    const update = (product_shop: string, type = 'Clothing') =>
        ProductFactory.updateProduct(type, id, {
            product_shop,
            product_name: 'New',
            product_price: null,
            isPublished: true,
            product_attributes: { size: 'L', brand: null, _id: 'x', unknown: 1 },
        } as any);

    await assert.rejects(update('other shop'), { status: 400 });
    await assert.rejects(update(shop, 'Nope'), { status: 400 });
    assert.deepStrictEqual(writes, {});

    await update(shop);
    assert.deepStrictEqual(writes, {
        child: { size: 'L' },
        product: { product_name: 'New', 'product_attributes.size': 'L' },
    });
});

test('updateNestedObjectParser flattens nested objects and keeps other values', () => {
    const date = new Date();
    assert.deepStrictEqual(
        updateNestedObjectParser({ a: 1, b: { c: 2, d: { e: 3 } }, list: [1], none: null, date }),
        { a: 1, 'b.c': 2, 'b.d.e': 3, list: [1], none: null, date },
    );
});
