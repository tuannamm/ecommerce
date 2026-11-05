import bcrypt from 'bcrypt-ts';
import crypto from 'crypto';
import { Types } from 'mongoose';

import { shopModel } from '../models';
import { KeyTokenService } from './key-token.service';
import { createTokenPair } from '../auth/authUtils';
import { getInfoData } from '../utils';
import { AuthFailureError, BadRequestError, ConflictRequestError } from '../core/error.response';

const RoleShop = {
  SHOP: 'SHOP',
  WRITER: 'WRITER',
  EDITOR: 'EDITOR',
  ADMIN: 'ADMIN',
};

export interface ISignup {
  name: string;
  email: string;
  password: string;
}

export interface ILogin {
  email: string;
  password: string;
  refreshToken?: string | null;
}

export class AccessService {

  /*
  1 - check email in dbs
  2 - match password
  3 - create privateKey/publicKey, generate access + refresh token
  4 - save keys and refresh token
  5 - get data return login
  */
  static login = async ({ email, password, refreshToken = null }: ILogin) => {
    // 1. Same generic error for unknown email and wrong password (no user enumeration)
    const foundShop = await shopModel.findOne({ email }).lean();
    if (!foundShop) {
      throw new AuthFailureError('Authentication error');
    }

    // 2.
    const match = await bcrypt.compare(password, foundShop.password);
    if (!match) {
      throw new AuthFailureError('Authentication error');
    }

    // 3.
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'pkcs1', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    });

    const tokens = await createTokenPair({
      payload: { userId: foundShop._id, email },
      publicKey,
      privateKey,
    });

    if (!tokens) {
      throw new BadRequestError('Create token error');
    }

    // 4.
    await KeyTokenService.upsertKeyToken({
      userId: foundShop._id,
      publicKey,
      privateKey,
      refreshToken: tokens.refreshToken,
      oldRefreshToken: refreshToken,
    });

    // 5.
    return {
      shop: getInfoData({
        fields: ['_id', 'name', 'email'],
        object: foundShop,
      }),
      tokens,
    };
  };

  static logout = async ({ keyStore }: { keyStore: { _id: Types.ObjectId } }) => {
    return KeyTokenService.removeKeyById(keyStore._id);
  };

  static signup = async ({ name, email, password }: ISignup) => {
    const holderShop = await shopModel.findOne({ email }).lean();
    if (holderShop) {
      throw new ConflictRequestError('Error: Shop already registered!');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newShop = await shopModel.create({
      name,
      email,
      password: passwordHash,
      roles: [RoleShop.SHOP],
    });

    if (!newShop) {
      throw new BadRequestError('Shop created failed');
    }

    // create privateKey and publicKey
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'pkcs1', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    });

    // create token pair
    const tokens = await createTokenPair({
      payload: { userId: newShop._id, email },
      publicKey,
      privateKey,
    });

    if (!tokens) {
      throw new BadRequestError('Create token error');
    }

    const keyStore = await KeyTokenService.upsertKeyToken({
      userId: newShop._id,
      publicKey: publicKey.toString(),
      privateKey: privateKey.toString(),
      refreshToken: tokens.refreshToken,
    });

    if (!keyStore) {
      throw new BadRequestError('Create key store error');
    }

    return {
      shop: getInfoData({
        fields: ['_id', 'name', 'email'],
        object: newShop,
      }),
      tokens,
    };
  };
}
