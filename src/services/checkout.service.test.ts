// run: node -r ts-node/register --test src/services/checkout.service.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { connection, Types } from 'mongoose';
import { cart, discount, order, product } from '../models';
import { CheckoutService } from './checkout.service';
import { DiscountService } from './discount.service';
import { RedisService } from './redis.service';

const id = () => new Types.ObjectId().toString();

test('checkoutReview sums every shop with DB prices and rejects bad orders', async () => {
    const [cartId, userId, shopA, shopB, a, b] = [id(), id(), id(), id(), id(), id()];
    const prices: Record<string, number> = { [a]: 100, [b]: 30 };
    const foundCart = {
        cart_userId: userId,
        cart_state: 'active',
        cart_products: [
            { productId: a, shopId: shopA },
            { productId: b, shopId: shopB },
        ],
    };
    (cart as any).findOne = async () => foundCart;
    (product as any).findOne = ({ _id }: any) => ({
        lean: async () => (String(_id) in prices ? { product_price: prices[String(_id)] } : null),
    });
    (discount as any).findOne = () => ({
        lean: async () => ({
            discount_type: 'percentage',
            discount_value: 10,
            discount_start_date: new Date(Date.now() - 60000),
            discount_end_date: new Date(Date.now() + 60000),
            discount_max_uses: 10,
            discount_uses_count: 0,
            discount_max_uses_per_user: 0,
            discount_min_order_value: 0,
            discount_users_used: [],
        }),
    });
    const order = (shopId: string, productId: string, quantity: number) => ({
        shopId,
        item_products: [{ productId, quantity, price: 1 }],
    });
    const run = (shop_order_ids: any, user = userId) =>
        CheckoutService.checkoutReview({ cartId, userId: user, shop_order_ids });
    const discounted = {
        ...order(shopA, a, 2),
        shop_discounts: [{ shopId: shopA, discountId: id(), codeId: 'SALE' }],
    };

    const result = await run([discounted, order(shopB, b, 1)]);
    assert.deepEqual(result.checkout_order, {
        totalPrice: 230,
        feeShip: 0,
        totalDiscount: 20,
        totalCheckout: 210,
    });
    assert.equal(result.shop_order_ids_new[0].priceApplyDiscount, 180);

    await assert.rejects(run([], id()), { message: 'Cart does not exist!' });
    await assert.rejects(run([discounted, discounted]), { status: 400 });
    await assert.rejects(run([order(shopA, b, 1)]), { status: 400 });
    await assert.rejects(run([order(shopA, a, -1)]), { status: 400 });
    await assert.rejects(run([{ shopId: shopA, item_products: [] }]), { status: 400 });

    // still in the cart, but the second product is gone from the DB
    foundCart.cart_products.push({ productId: id(), shopId: shopA });
    const gone = { productId: foundCart.cart_products[2].productId, quantity: 1 };
    await assert.rejects(
        run([{ shopId: shopA, item_products: [{ productId: a, quantity: 1 }, gone] }]),
        { message: 'Order wrong!' },
    );
});

test('orderByUser passes the session to every write and stops on any conflict', async () => {
    const [cartId, userId, shopId, a, b] = [id(), id(), id(), id(), id()];
    (cart as any).findOne = async () => ({
        cart_userId: userId,
        cart_state: 'active',
        cart_products: [a, b].map((productId) => ({ productId, shopId })),
    });
    (product as any).findOne = () => ({ lean: async () => ({ product_price: 10 }) });
    (DiscountService as any).getDiscountAmount = async () => ({ discount: 5 });

    // rolling back is MongoDB's job: here an error only has to leave the transaction
    const session = {};
    (connection as any).transaction = async (fn: any) => fn(session);
    let soldOut = '';
    let inCart = 1;
    let discountLeft = 1;
    let created: any[] = [];
    const sessions: unknown[] = [];
    (RedisService as any).acquireLock = async (productId: string, _q: number, _c: string, s: any) => {
        sessions.push(s);
        return productId === soldOut ? null : { key: productId, token: 't' };
    };
    (RedisService as any).releaseLock = async () => 1;
    (cart as any).updateOne = async (_f: unknown, _u: unknown, options: any) => {
        sessions.push(options.session);
        return { modifiedCount: inCart };
    };
    (discount as any).updateOne = async (_f: unknown, _u: unknown, options: any) => {
        sessions.push(options.session);
        return { modifiedCount: discountLeft };
    };
    (order as any).create = async (docs: any[], options: any) => {
        sessions.push(options.session);
        created.push(...docs);
        return docs;
    };
    const run = (shop_order_ids: any, user_payment: any = { method: 'cod', card: '4111' }) =>
        CheckoutService.orderByUser({ cartId, userId, shop_order_ids, user_payment });
    const orders = [
        {
            shopId,
            shop_discounts: [{ shopId, discountId: '', codeId: 'SALE' }],
            item_products: [a, b].map((productId) => ({ productId, quantity: 2 })),
        },
    ];

    const newOrder: any = await run(orders);
    assert.equal(newOrder.order_checkout.totalCheckout, 35);
    assert.deepEqual(newOrder.order_payment, { method: 'cod' });
    assert.equal(sessions.length, 6);
    assert.ok(sessions.every((s) => s === session));

    created = [];
    soldOut = b;
    await assert.rejects(run(orders), { status: 400 });
    soldOut = '';
    inCart = 0;
    await assert.rejects(run(orders), { message: 'Your cart has changed!' });
    inCart = 1;
    discountLeft = 0;
    await assert.rejects(run(orders), { message: 'Discount can no longer be used!' });
    await assert.rejects(run([]), { message: 'Order has no products!' });
    await assert.rejects(run(orders, { method: {} }), { status: 400 });
    assert.equal(created.length, 0);
});
