import _ from 'lodash';

export const getInfoData = ({ fields = [], object = {} }: { fields: string[]; object: object }) => {
    return _.pick(object, fields);
};

// mongoose projections: ['a', 'b'] => { a: 1, b: 1 } / { a: 0, b: 0 }
export const selectData = (fields: string[]) =>
    Object.fromEntries(fields.map((f) => [f, 1 as const]));

export const unSelectData = (fields: string[]) =>
    Object.fromEntries(fields.map((f) => [f, 0 as const]));

export const removeUndefinedObject = (obj: any) => {
    Object.keys(obj).forEach((k) => {
        if (obj[k] == null) {
            delete obj[k];
        }
    });

    return obj;
};

// { a: { b: 1, c: 2 } } => { 'a.b': 1, 'a.c': 2 }, so $set keeps the nested keys that were not sent
export const updateNestedObjectParser = (obj: any) => {
    const final: Record<string, unknown> = {};
    Object.keys(obj).forEach((k) => {
        // isPlainObject is false for null, arrays, Date and ObjectId: those are values, not nesting
        if (_.isPlainObject(obj[k])) {
            const response = updateNestedObjectParser(obj[k]);
            Object.keys(response).forEach((a) => {
                final[`${k}.${a}`] = response[a];
            });
        } else {
            final[k] = obj[k];
        }
    });
    return final;
};
