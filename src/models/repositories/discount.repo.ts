import { Model } from 'mongoose';
import { discount } from '../discount.model';
import { unSelectData } from '../../utils';

export const checkDiscountExists = async (model: Model<any>, filter: Record<string, unknown>) => {
    return await model.findOne(filter).lean();
};

export interface DiscountFilterInterface {
    discount_shopId?: string;
    discount_is_active?: boolean;
}

interface FindAllDiscountCodesInterface {
    limit?: number;
    page?: number;
    sort?: string;
    filter: DiscountFilterInterface;
    unSelect: string[];
}

export const findAllDiscountCodesUnSelect = async ({
    limit = 50,
    page = 1,
    sort = 'ctime',
    filter,
    unSelect,
}: FindAllDiscountCodesInterface) => {
    const skip = (page - 1) * limit;
    const sortBy: Record<string, 1 | -1> = sort === 'ctime' ? { _id: -1 } : { _id: 1 };

    return await discount
        .find(filter)
        .sort(sortBy)
        .skip(skip)
        .limit(limit)
        .select(unSelectData(unSelect))
        .lean();
};
