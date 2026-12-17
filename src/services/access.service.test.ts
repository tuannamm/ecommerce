// run: node -r ts-node/register --test src/services/access.service.test.ts
import assert from 'node:assert';
import crypto from 'node:crypto';
import { test } from 'node:test';
import { Types } from 'mongoose';

import { createTokenPair } from '../auth/authUtils';
import { shopModel } from '../models';
import { AccessService } from './access.service';
import { KeyTokenService } from './key-token.service';

test('refresh rotates once, reuse removes the session', async () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'pkcs1', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
  });
  const userId = new Types.ObjectId().toString();
  const email = 'a@b.c';
  const first = (await createTokenPair({ payload: { userId, email }, publicKey, privateKey }))!;

  let store: any = {
    _id: new Types.ObjectId(),
    publicKey,
    privateKey,
    refreshToken: first.refreshToken,
    refreshTokenUsed: [],
  };
  // in-memory stand-ins for the DB calls
  (shopModel as any).findOne = () => ({ lean: async () => ({ _id: userId, email }) });
  KeyTokenService.findByRefreshTokenUsed = (async (t: string) =>
    store?.refreshTokenUsed.includes(t) ? store : null) as any;
  KeyTokenService.findByRefreshToken = (async (t: string) =>
    store?.refreshToken === t ? store : null) as any;
  KeyTokenService.removeKeyById = (async () => (store = null)) as any;
  KeyTokenService.rotateRefreshToken = (async (_id: unknown, old: string, next: string) => {
    store.refreshTokenUsed.push(old);
    store.refreshToken = next;
    return store;
  }) as any;

  await assert.rejects(AccessService.handlerRefreshToken(first.accessToken), { status: 401 });
  const { tokens } = await AccessService.handlerRefreshToken(first.refreshToken);
  assert.notStrictEqual(tokens.refreshToken, first.refreshToken);
  await assert.rejects(AccessService.handlerRefreshToken(first.refreshToken), { status: 403 });
  assert.strictEqual(store, null);
  await assert.rejects(AccessService.handlerRefreshToken(tokens.refreshToken), { status: 401 });
});
