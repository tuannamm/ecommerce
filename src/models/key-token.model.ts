import { model, Schema } from 'mongoose';

const DOCUMENT_NAME = 'key';
const COLLECTION_NAME = 'keys';

export const keyTokenSchema = new Schema(
  {
    users: {
      type: Schema.Types.ObjectId,
      ref: 'shop',
    },
    publicKey: {
      type: String,
      required: true,
    },
    privateKey: {
      type: String,
      required: false,
    },
    // refresh token currently in use
    refreshToken: {
      type: String,
      required: true,
    },
    // refresh tokens that were already used (rotated out)
    refreshTokenUsed: {
      type: Array,
      default: [],
    },
  },
  {
    timestamps: true,
    collection: COLLECTION_NAME,
    versionKey: false,
  },
);

export const keyTokenModel = model(DOCUMENT_NAME, keyTokenSchema);
