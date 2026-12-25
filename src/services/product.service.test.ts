// run: node -r ts-node/register --test src/services/product.service.test.ts
import assert from 'node:assert';
import { test } from 'node:test';
import { Types } from 'mongoose';

import { inventory } from '../models/inventory.model';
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

test('create also inserts the stock of the new product', async () => {
    const _id = new Types.ObjectId();
    const product_shop = new Types.ObjectId();
    let stock: any;
    (clothing as any).create = async () => ({ _id });
    (product as any).create = async (body: any) => body;
    (inventory as any).create = async (body: any) => (stock = body);

    const created: any = await ProductFactory.createProduct('Clothing', {
        product_shop,
        product_quantity: 7,
        product_attributes: {},
    } as any);

    assert.equal(created._id, _id);
    assert.deepStrictEqual(stock, {
        inven_productId: _id,
        inven_stock: 7,
        inven_location: undefined,
        inven_shopId: product_shop,
    });
});

test('updateNestedObjectParser flattens nested objects and keeps other values', () => {
    const date = new Date();
    assert.deepStrictEqual(
        updateNestedObjectParser({ a: 1, b: { c: 2, d: { e: 3 } }, list: [1], none: null, date }),
        { a: 1, 'b.c': 2, 'b.d.e': 3, list: [1], none: null, date },
    );
});
