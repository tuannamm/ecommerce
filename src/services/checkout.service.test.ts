// run: node -r ts-node/register --test src/services/checkout.service.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Types } from 'mongoose';
import { cart, discount, product } from '../models';
import { CheckoutService } from './checkout.service';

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
