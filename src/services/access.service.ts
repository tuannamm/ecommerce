import bcrypt from 'bcrypt-ts';
import crypto from 'crypto';

import { shopModel } from '../models';
import { KeyTokenService } from './key-token.service';
import { createTokenPair } from '../auth/authUtils';
import { getInfoData } from '../utils';
import { BadRequestError, ConflictRequestError } from '../core/error.response';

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

export class AccessService {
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

    const publicKeyString = await KeyTokenService.createKeyToken({
      userId: newShop._id,
      publicKey: publicKey.toString(),
      privateKey: privateKey.toString(),
    });

    if (!publicKeyString) {
      throw new BadRequestError('Create public key error');
    }

    // create token pair
    const tokens = await createTokenPair({
      payload: { userId: newShop._id, email },
      publicKey,
      privateKey,
    });

    return {
      shop: getInfoData({
        fields: ['_id', 'name', 'email'],
        object: newShop,
      }),
      tokens,
    };
  };
}
