import bcrypt from 'bcrypt-ts';
import crypto from 'crypto';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { Types } from 'mongoose';

import { shopModel } from '../models';
import { KeyTokenService } from './key-token.service';
import { createTokenPair } from '../auth/authUtils';
import { getInfoData } from '../utils';
import {
  AuthFailureError,
  BadRequestError,
  ConflictRequestError,
  ForbiddenError,
} from '../core/error.response';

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

  /*
  1 - token already used => stolen: remove keyStore, force login again
  2 - token must be the current one of some keyStore
  3 - verify token, check the shop still exists
  4 - create new pair, move old refresh token to refreshTokenUsed
  */
  static handlerRefreshToken = async (refreshToken: unknown) => {
    if (typeof refreshToken !== 'string' || !refreshToken) {
      throw new AuthFailureError('Invalid request');
    }

    // 1. has this token been used before?
    const foundToken = await KeyTokenService.findByRefreshTokenUsed(refreshToken);
    if (foundToken) {
      await KeyTokenService.removeKeyById(foundToken._id);
      throw new ForbiddenError('Something wrong happened !! Pls relogin');
    }

    // 2.
    const holderToken = await KeyTokenService.findByRefreshToken(refreshToken);
    if (!holderToken) {
      throw new AuthFailureError('Shop not registered');
    }

    // 3.
    let decoded: JwtPayload;
    try {
      decoded = jwt.verify(refreshToken, holderToken.publicKey, {
        algorithms: ['RS256'],
      }) as JwtPayload;
    } catch {
      throw new AuthFailureError('Invalid token');
    }
    const { userId, email } = decoded;

    const foundShop = await shopModel.findOne({ email }).lean();
    if (!foundShop) {
      throw new AuthFailureError('Shop not registered');
    }

    // 4. same key pair, so the old token stays recognisable as this session's
    const tokens = await createTokenPair({
      payload: { userId, email },
      publicKey: holderToken.publicKey,
      privateKey: holderToken.privateKey!,
    });
    if (!tokens) {
      throw new BadRequestError('Create token error');
    }

    const rotated = await KeyTokenService.rotateRefreshToken(
      holderToken._id,
      refreshToken,
      tokens.refreshToken,
    );
    if (!rotated) {
      // lost a race: another request already used this token
      await KeyTokenService.removeKeyById(holderToken._id);
      throw new ForbiddenError('Something wrong happened !! Pls relogin');
    }

    return {
      shop: getInfoData({ fields: ['_id', 'name', 'email'], object: foundShop }),
      tokens,
    };
  };
}
