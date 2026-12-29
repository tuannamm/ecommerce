import { connection, Types } from 'mongoose';
import { BadRequestError } from '../core/error.response';
import {
    checkProductByServer,
    findCartById,
    order,
    removeProductFromCart,
} from '../models';
import { DiscountService } from './discount.service';
import { RedisService } from './redis.service';

interface ShopOrder {
    shopId: string;
    shop_discounts?: { shopId: string; discountId: string; codeId: string }[];
    item_products: { productId: string; quantity: number; price?: number }[];
}

export class CheckoutService {
    // login and without login
    /*
        {
            cartId,
            userId,
            shop_order_ids: [
                {
                    shopId,
                    shop_discounts: [],
                    item_products: [
                        {
                            price,
                            quantity,
                            productId
                        }
                    ]
                },
                {
                    shopId,
                    shop_discounts: [
                        {
                            shopId,
                            discountId,
                            codeId
                        }
                    ],
                    item_products: [
                        {
                            price,
                            quantity,
                            productId
                        }
                    ]
                }
            ]
        }
    */
    static async checkoutReview({
        cartId,
        userId,
        shop_order_ids = [],
    }: {
        cartId: string;
        userId: string;
        shop_order_ids?: ShopOrder[];
    }) {
        if (!Types.ObjectId.isValid(cartId)) throw new BadRequestError('Invalid cart id');
        const foundCart = await findCartById(cartId);
        if (
            !foundCart ||
            String(foundCart.cart_userId) !== userId ||
            foundCart.cart_state !== 'active'
        ) {
            throw new BadRequestError('Cart does not exist!');
        }

        // a repeated shop would get its discount twice
        if (
            !Array.isArray(shop_order_ids) ||
            new Set(shop_order_ids.map((order) => order.shopId)).size !== shop_order_ids.length
        ) {
            throw new BadRequestError('Invalid shop_order_ids');
        }

        const checkout_order = {
            totalPrice: 0, // before discounts
            feeShip: 0,
            totalDiscount: 0,
            totalCheckout: 0, // what the user pays
        };
        const shop_order_ids_new = [];

        for (const { shopId, shop_discounts = [], item_products = [] } of shop_order_ids) {
            // also stops a shop's discount from being used on another shop's products
            const isValidOrder = item_products.every(
                ({ productId, quantity }) =>
                    Number.isInteger(quantity) &&
                    quantity > 0 &&
                    foundCart.cart_products.some(
                        (item) =>
                            String(item.productId) === productId && String(item.shopId) === shopId,
                    ),
            );
            if (!isValidOrder) throw new BadRequestError('Order wrong!');

            const products = (await checkProductByServer(item_products)).filter(
                (product) => product !== undefined,
            );
            if (!products.length || products.length !== item_products.length) {
                throw new BadRequestError('Order wrong!');
            }

            const checkoutPrice = products.reduce((acc, p) => acc + p.quantity * p.price, 0);
            checkout_order.totalPrice += checkoutPrice;

            const itemCheckout = {
                shopId,
                shop_discounts,
                priceRaw: checkoutPrice,
                priceApplyDiscount: checkoutPrice,
                item_products: products,
            };

            // shortcut: only the first discount of each shop is applied, loop when they can be combined
            if (shop_discounts.length > 0) {
                const { discount } = await DiscountService.getDiscountAmount({
                    code: String(shop_discounts[0].codeId),
                    userId,
                    shopId,
                    products,
                });
                checkout_order.totalDiscount += discount;
                itemCheckout.priceApplyDiscount = checkoutPrice - discount;
            }

            checkout_order.totalCheckout += itemCheckout.priceApplyDiscount;
            shop_order_ids_new.push(itemCheckout);
        }

        return { shop_order_ids, shop_order_ids_new, checkout_order };
    }

    // everything is written in one transaction: an error or a crash leaves nothing behind
    // needs MongoDB to run as a replica set
    static async orderByUser({
        shop_order_ids,
        cartId,
        userId,
        user_address = {},
        user_payment = {},
    }: {
        shop_order_ids: ShopOrder[];
        cartId: string;
        userId: string;
        user_address?: object;
        user_payment?: { method?: string };
    }) {
        const method = user_payment?.method;
        if (method !== undefined && typeof method !== 'string') {
            throw new BadRequestError('Invalid payment method');
        }

        const { shop_order_ids_new, checkout_order } = await CheckoutService.checkoutReview({
            cartId,
            userId,
            shop_order_ids,
        });

        const products = shop_order_ids_new.flatMap((shopOrder) => shopOrder.item_products);
        if (!products.length) throw new BadRequestError('Order has no products!');

        // runs again from the start when another transaction changed the same documents
        return await connection.transaction(async (session) => {
            for (const { productId, quantity } of products) {
                // acquireLock also checks and lowers the stock
                const lock = await RedisService.acquireLock(productId, quantity, cartId, session);
                if (!lock) {
                    throw new BadRequestError(
                        'Some products have been updated, please go back to your cart!',
                    );
                }
                await RedisService.releaseLock(lock);

                // a second order from the same cart stops here
                const { modifiedCount } = await removeProductFromCart({
                    cartId,
                    productId,
                    session,
                });
                if (!modifiedCount) throw new BadRequestError('Your cart has changed!');
            }

            for (const { shopId, shop_discounts } of shop_order_ids_new) {
                if (shop_discounts.length > 0) {
                    await DiscountService.useDiscountCode({
                        code: String(shop_discounts[0].codeId),
                        shopId,
                        userId,
                        session,
                    });
                }
            }

            const [newOrder] = await order.create(
                [
                    {
                        order_userId: userId,
                        order_checkout: checkout_order,
                        order_shipping: user_address,
                        order_payment: { method },
                        order_products: shop_order_ids_new,
                    },
                ],
                { session },
            );
            return newOrder;
        });
    }
}
