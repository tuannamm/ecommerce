import { keyTokenModel } from '../models/key-token.model';
import { Types } from 'mongoose';

interface CreateKeyTokenInterface {
  userId: Types.ObjectId;
  publicKey: string;
  privateKey: string;
}

export class KeyTokenService {
  static createKeyToken = async ({ userId, publicKey, privateKey }: CreateKeyTokenInterface) => {
    try {
      // const token = await keyTokenModel.create({
      //   users: userId,
      //   publicKey,
      //   privateKey,
      // });
      // return token ? token.publicKey : null;
    } catch (error) {
      console.log('error', error);
    }
  };

  /**
   * Upsert the key pair for a user on login.
   * `refreshToken` holds the current token; if the client sent an old one,
   * it is moved into `refreshTokenUsed`.
   */
  static upsertKeyToken = async ({
    userId,
    publicKey,
    privateKey,
    refreshToken,
    oldRefreshToken = null,
  }: CreateKeyTokenInterface & { refreshToken: string; oldRefreshToken?: string | null }) => {
    const filter = { users: userId };
    const update: Record<string, unknown> = {
      $set: { publicKey, privateKey, refreshToken },
    };

    if (oldRefreshToken) {
      update.$addToSet = { refreshTokenUsed: oldRefreshToken };
    }

    return keyTokenModel.findOneAndUpdate(filter, update, { upsert: true, new: true }).lean();
  };

  static findByUserId = async (userId: string) => {
    return keyTokenModel.findOne({ users: new Types.ObjectId(userId) }).lean();
  };

  static findByRefreshTokenUsed = async (refreshToken: string) => {
    return keyTokenModel.findOne({ refreshTokenUsed: refreshToken }).lean();
  };

  static findByRefreshToken = async (refreshToken: string) => {
    return keyTokenModel.findOne({ refreshToken }).lean();
  };

  // Matches on the old token so only one of two concurrent requests can rotate it
  static rotateRefreshToken = async (
    id: Types.ObjectId,
    oldRefreshToken: string,
    refreshToken: string,
  ) => {
    return keyTokenModel
      .findOneAndUpdate(
        { _id: id, refreshToken: oldRefreshToken },
        { $set: { refreshToken }, $addToSet: { refreshTokenUsed: oldRefreshToken } },
        { new: true },
      )
      .lean();
  };

  static removeKeyById = async (id: Types.ObjectId) => {
    return keyTokenModel.deleteOne({ _id: id });
  };
}
