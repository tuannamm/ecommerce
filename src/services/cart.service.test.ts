// run: node -r ts-node/register --test src/services/cart.service.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Types } from 'mongoose';
import { cart, product } from '../models';
import { CartService } from './cart.service';

test('addToCartV2 changes by the difference, removes at 0 and rejects bad input', async () => {
    const userId = new Types.ObjectId().toString();
    const shopId = new Types.ObjectId();
    const _id = new Types.ObjectId();
    let updated: object | null = {};
    let filter: any;
    let update: any;
    (product as any).findOne = () => ({ lean: async () => ({ _id, product_shop: shopId }) });
    (cart as any).findOneAndUpdate = async (query: unknown, body: unknown) => {
        filter = query;
        update = body;
        return updated;
    };
    const run = (quantity: number, old_quantity: number, shop = shopId.toString()) =>
        CartService.addToCartV2({
            userId,
            shop_order_ids: [
                { shopId: shop, item_products: [{ productId: _id.toString(), quantity, old_quantity }] },
            ],
        });

    await run(2, 5);
    assert.equal(update.$inc['cart_products.$.quantity'], -3);
    assert.equal(filter.cart_products.$elemMatch.quantity, 5);

    await run(0, 5);
    assert.deepEqual(update.$pull, { cart_products: { productId: _id } });
    assert.equal(update.$inc.cart_count_product, -1);

    await assert.rejects(run(-1, 5), { status: 400 });
    await assert.rejects(run(2, 0), { status: 400 });
    await assert.rejects(run(2, 5, userId), { status: 400 });
    await assert.rejects(CartService.addToCartV2({ userId, shop_order_ids: [] }), { status: 400 });

    updated = null;
    await assert.rejects(run(2, 5), { status: 409 });
    await assert.rejects(run(0, 5), { status: 400 });
});
