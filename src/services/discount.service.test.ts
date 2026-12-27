// run: node -r ts-node/register --test src/services/discount.service.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Types } from 'mongoose';
import { discount, product } from '../models';
import { DiscountService } from './discount.service';

test('creates a discount and rejects invalid dates and active duplicates', async () => {
    const shopId = new Types.ObjectId();
    const payload = {
        code: 'SALE', start_date: new Date(Date.now() - 60000), end_date: new Date(Date.now() + 60000),
        is_active: true, shopId, applies_to: 'all' as const, name: 'Sale', description: 'Sale',
        type: 'percentage' as const, value: 10, max_uses: 10, uses_count: 0, max_uses_per_user: 1,
        product_ids: [new Types.ObjectId()],
    };
    let found: object | null = null;
    let filter: any;
    (discount as any).findOne = (query: unknown) => {
        filter = query;
        return { lean: async () => found };
    };
    (discount as any).create = async (data: unknown) => data;

    const result: any = await DiscountService.createDiscountCode(payload);
    assert.deepEqual(result.discount_product_ids, []);
    assert.equal(result.discount_min_order_value, 0);
    assert.equal(filter.discount_shopId.toString(), shopId.toString());
    await assert.rejects(DiscountService.createDiscountCode({ ...payload, end_date: payload.start_date }), { status: 400 });
    await assert.rejects(DiscountService.createDiscountCode({ ...payload, start_date: new Date(Date.now() + 30000) }), { status: 400 });
    found = { discount_is_active: true };
    await assert.rejects(DiscountService.createDiscountCode(payload), { message: 'Discount exists!' });
});

test('lists the published products a discount code applies to', async () => {
    const shopId = new Types.ObjectId().toString();
    const ids = [new Types.ObjectId()];
    let found: object | null = { discount_applies_to: 'all', discount_product_ids: [] };
    let discountFilter: any;
    let productFilter: any;
    let skipped: number | undefined;
    (discount as any).findOne = (query: unknown) => {
        discountFilter = query;
        return { lean: async () => found };
    };
    const chain: any = {
        sort: () => chain,
        skip: (n: number) => {
            skipped = n;
            return chain;
        },
        limit: () => chain,
        select: () => chain,
        lean: async () => [],
    };
    (product as any).find = (query: unknown) => {
        productFilter = query;
        return chain;
    };
    const params = { code: 'SALE', shopId, limit: 10, page: 2 };

    await DiscountService.getAllDiscountCodesWithProduct(params);
    assert.equal(discountFilter.discount_is_active, true);
    assert.deepEqual(productFilter, { product_shop: shopId, isPublished: true });
    assert.equal(skipped, 10);

    found = { discount_applies_to: 'specific', discount_product_ids: ids };
    await DiscountService.getAllDiscountCodesWithProduct(params);
    assert.deepEqual(productFilter, { product_shop: shopId, isPublished: true, _id: { $in: ids } });

    await assert.rejects(DiscountService.getAllDiscountCodesWithProduct({ ...params, page: 0 }), { status: 400 });
    await assert.rejects(DiscountService.getAllDiscountCodesWithProduct({ ...params, shopId: 'x' }), { status: 400 });
    found = null;
    await assert.rejects(DiscountService.getAllDiscountCodesWithProduct(params), { message: 'Discount not found' });
});

test('lists the active discount codes of a shop', async () => {
    const shopId = new Types.ObjectId().toString();
    const calls: Record<string, unknown> = {};
    const chain: any = { lean: async () => [] };
    for (const name of ['sort', 'skip', 'limit', 'select']) {
        chain[name] = (value: unknown) => {
            calls[name] = value;
            return chain;
        };
    }
    (discount as any).find = (query: unknown) => {
        calls.find = query;
        return chain;
    };

    await DiscountService.getAllDiscountCodesByShop({ shopId, limit: 10, page: 3 });
    assert.deepEqual(calls, {
        find: { discount_shopId: shopId, discount_is_active: true },
        sort: { _id: -1 },
        skip: 20,
        limit: 10,
        select: { __v: 0, discount_shopId: 0 },
    });
    await assert.rejects(DiscountService.getAllDiscountCodesByShop({ shopId, limit: 101 }), { status: 400 });
    await assert.rejects(DiscountService.getAllDiscountCodesByShop({ shopId: 'x' }), { status: 400 });
});
