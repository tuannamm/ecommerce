import _ from 'lodash';

export const getInfoData = ({
  fields = [],
  object = {},
}: {
  fields: string[];
  object: object;
}) => {
  return _.pick(object, fields);
};

// mongoose projections: ['a', 'b'] => { a: 1, b: 1 } / { a: 0, b: 0 }
export const selectData = (fields: string[]) => Object.fromEntries(fields.map((f) => [f, 1 as const]));

export const unSelectData = (fields: string[]) => Object.fromEntries(fields.map((f) => [f, 0 as const]));
