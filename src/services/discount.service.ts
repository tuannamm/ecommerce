import { ClientSession, Types } from 'mongoose';
import { BadRequestError } from '../core/error.response';
import {
    checkDiscountExists,
    discount,
    findAllDiscountCodesUnSelect,
    findAllProducts,
    ProductFilterInterface,
} from '../models';

interface DiscountPayload {
    code: string;
    start_date: string | Date;
    end_date: string | Date;
    is_active: boolean;
    shopId: string | Types.ObjectId;
    min_order_value?: number;
    product_ids?: Types.ObjectId[];
    applies_to: 'all' | 'specific';
    name: string;
    description: string;
    type: 'fixed_amount' | 'percentage';
    value: number;
    max_value?: number;
    max_uses: number;
    uses_count: number;
    max_uses_per_user: number;
    users_used?: unknown[];
}

interface OrderProduct {
    // needed for a discount that applies to specific products
    productId?: string;
    quantity: number;
    price: number;
}

const checkListParams = ({
    limit,
    page,
    shopId,
}: {
    limit: number;
    page: number;
    shopId: string;
}) => {
    if (!Number.isInteger(page) || page < 1) throw new BadRequestError('Invalid page');
    if (!Number.isInteger(limit) || limit < 1 || limit > 100)
        throw new BadRequestError('Invalid limit');
    if (!Types.ObjectId.isValid(shopId)) throw new BadRequestError('Invalid shop id');
};

export class DiscountService {
    static async createDiscountCode(payload: DiscountPayload) {
        const {
            code,
            start_date,
            end_date,
            is_active,
            shopId,
            min_order_value,
            product_ids,
            applies_to,
            name,
            description,
            type,
            value,
            max_value,
            max_uses,
            uses_count,
            max_uses_per_user,
            users_used,
        } = payload;
        const startDate = new Date(start_date);
        const endDate = new Date(end_date);
        if (
            Number.isNaN(startDate.getTime()) ||
            Number.isNaN(endDate.getTime()) ||
            startDate >= endDate
        ) {
            throw new BadRequestError('Start date must be before end date');
        }
        const now = new Date();
        if (now < startDate || now > endDate) {
            throw new BadRequestError('Discount code has expired!');
        }
        if (!Types.ObjectId.isValid(shopId)) throw new BadRequestError('Invalid shop id');

        const foundDiscount = await checkDiscountExists(discount, {
            discount_code: code,
            discount_shopId: shopId,
            discount_is_active: true,
        });
        if (foundDiscount) {
            throw new BadRequestError('Discount exists!');
        }

        return discount.create({
            discount_name: name,
            discount_description: description,
            discount_type: type,
            discount_code: code,
            discount_value: value,
            discount_min_order_value: min_order_value || 0,
            discount_max_value: max_value,
            discount_start_date: startDate,
            discount_end_date: endDate,
            discount_max_uses: max_uses,
            discount_uses_count: uses_count,
            discount_users_used: users_used,
            discount_shopId: shopId,
            discount_max_uses_per_user: max_uses_per_user,
            discount_is_active: is_active,
            discount_applies_to: applies_to,
            discount_product_ids: applies_to === 'all' ? [] : product_ids,
        });
    }

    // published products that a discount code can be used on
    static async getAllDiscountCodesWithProduct({
        code,
        shopId,
        limit = 50,
        page = 1,
    }: {
        code: string;
        shopId: string;
        limit?: number;
        page?: number;
    }) {
        checkListParams({ limit, page, shopId });

        const foundDiscount = await checkDiscountExists(discount, {
            discount_code: code,
            discount_shopId: shopId,
            discount_is_active: true,
        });
        if (!foundDiscount) throw new BadRequestError('Discount not found');

        const filter: ProductFilterInterface = { product_shop: shopId, isPublished: true };
        if (foundDiscount.discount_applies_to === 'specific') {
            filter._id = { $in: foundDiscount.discount_product_ids };
        }

        return await findAllProducts({
            filter,
            limit,
            page,
            sort: 'ctime',
            select: ['product_name'],
        });
    }

    static async getAllDiscountCodesByShop({
        shopId,
        limit = 50,
        page = 1,
    }: {
        shopId: string;
        limit?: number;
        page?: number;
    }) {
        checkListParams({ limit, page, shopId });

        return await findAllDiscountCodesUnSelect({
            limit,
            page,
            filter: { discount_shopId: shopId, discount_is_active: true },
            unSelect: ['__v', 'discount_shopId'],
        });
    }

    // only calculates: does not record that the code was used
    static async getDiscountAmount({
        code,
        userId,
        shopId,
        products,
    }: {
        code: string;
        userId: string;
        shopId: string;
        products: OrderProduct[];
    }) {
        if (!Types.ObjectId.isValid(shopId)) throw new BadRequestError('Invalid shop id');
        if (
            !Array.isArray(products) ||
            products.some((p) => !Number.isInteger(p.quantity) || p.quantity < 1 || !(p.price >= 0))
        ) {
            throw new BadRequestError('Invalid product quantity or price');
        }

        const foundDiscount = await checkDiscountExists(discount, {
            discount_code: code,
            discount_shopId: shopId,
            discount_is_active: true,
        });
        if (!foundDiscount) throw new BadRequestError('Discount not found');

        const {
            discount_type,
            discount_value,
            discount_max_value,
            discount_start_date,
            discount_end_date,
            discount_max_uses,
            discount_uses_count,
            discount_max_uses_per_user,
            discount_min_order_value,
            discount_users_used,
            discount_applies_to,
            discount_product_ids,
        } = foundDiscount;

        const now = new Date();
        if (now < discount_start_date || now > discount_end_date) {
            throw new BadRequestError('Discount code has expired!');
        }
        if (discount_uses_count >= discount_max_uses) {
            throw new BadRequestError('Discount has run out!');
        }

        const totalOrder = products.reduce((acc, p) => acc + p.quantity * p.price, 0);
        if (totalOrder < discount_min_order_value) {
            throw new BadRequestError(
                `Discount requires a minimum order value of ${discount_min_order_value}!`,
            );
        }

        // 0 means no limit per user; discount_users_used holds one { userId } per use
        if (discount_max_uses_per_user > 0) {
            const userUses = discount_users_used.filter(
                (user: { userId: unknown }) => String(user.userId) === String(userId),
            ).length;
            if (userUses >= discount_max_uses_per_user) {
                throw new BadRequestError('You have used up this discount!');
            }
        }

        // the minimum order value counts the whole order, the discount only the products it applies to
        let discountable = totalOrder;
        if (discount_applies_to === 'specific') {
            const ids = new Set(discount_product_ids.map(String));
            const eligible = products.filter((p) => ids.has(String(p.productId)));
            if (!eligible.length) {
                throw new BadRequestError('Discount does not apply to these products!');
            }
            discountable = eligible.reduce((acc, p) => acc + p.quantity * p.price, 0);
        }

        const rawAmount =
            discount_type === 'fixed_amount'
                ? discount_value
                : (discountable * discount_value) / 100;
        // never above the discount's cap, nor above the products it applies to
        const amount = Math.min(rawAmount, discount_max_value ?? Infinity, discountable);

        return { totalOrder, discount: amount, totalPrice: totalOrder - amount };
    }

    // records one use; checking the limits and counting the use is one atomic step
    static async useDiscountCode({
        code,
        shopId,
        userId,
        session,
    }: {
        code: string;
        shopId: string;
        userId: string;
        session?: ClientSession;
    }) {
        const userUses = {
            $size: {
                $filter: {
                    input: '$discount_users_used',
                    cond: { $eq: ['$$this.userId', userId] },
                },
            },
        };
        const { modifiedCount } = await discount.updateOne(
            {
                discount_code: code,
                discount_shopId: shopId,
                discount_is_active: true,
                $expr: {
                    $and: [
                        { $lt: ['$discount_uses_count', '$discount_max_uses'] },
                        {
                            $or: [
                                // 0 means no limit per user
                                { $lte: ['$discount_max_uses_per_user', 0] },
                                { $lt: [userUses, '$discount_max_uses_per_user'] },
                            ],
                        },
                    ],
                },
            },
            { $inc: { discount_uses_count: 1 }, $push: { discount_users_used: { userId } } },
            { session },
        );
        if (!modifiedCount) throw new BadRequestError('Discount can no longer be used!');
    }

    static async deleteDiscountCode({ code, shopId }: { code: string; shopId: string }) {
        if (!Types.ObjectId.isValid(shopId)) throw new BadRequestError('Invalid shop id');

        // inactive discounts can share the code: delete the active one first
        const deleted = await discount.findOneAndDelete(
            { discount_code: code, discount_shopId: shopId },
            { sort: { discount_is_active: -1 } },
        );
        if (!deleted) throw new BadRequestError('Discount not found');

        return deleted;
    }

    // gives back one use of the code, even if the discount is no longer active
    static async cancelDiscountCode({
        code,
        shopId,
        userId,
    }: {
        code: string;
        shopId: string;
        userId: string;
    }) {
        if (!Types.ObjectId.isValid(shopId)) throw new BadRequestError('Invalid shop id');

        // $pull would remove every use of this user, so blank exactly one, then pull the blank
        const released = await discount.findOneAndUpdate(
            {
                discount_code: code,
                discount_shopId: shopId,
                'discount_users_used.userId': userId,
            },
            {
                $set: { 'discount_users_used.$.userId': null },
                $inc: { discount_uses_count: -1 },
            },
        );
        if (!released) throw new BadRequestError('Discount not found or not used by this user');

        return await discount.findByIdAndUpdate(
            released._id,
            { $pull: { discount_users_used: { userId: null } } },
            { returnDocument: 'after' },
        );
    }
}
