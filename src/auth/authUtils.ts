import { KeyObject, randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { Types } from 'mongoose';

import { AuthFailureError } from '../core/error.response';
import { KeyTokenService } from '../services/key-token.service';

const HEADER = {
  CLIENT_ID: 'x-client-id',
  AUTHORIZATION: 'authorization',
};

type KeyStore = NonNullable<Awaited<ReturnType<typeof KeyTokenService.findByUserId>>>;

declare global {
  namespace Express {
    interface Request {
      keyStore?: KeyStore;
      user?: JwtPayload;
    }
  }
}

interface CreateTokenPairInterface {
  payload: any;
  publicKey: string | KeyObject;
  privateKey: string | KeyObject;
}

export const createTokenPair = async ({
  payload,
  publicKey,
  privateKey,
}: CreateTokenPairInterface) => {
  try {
    const accessToken = await jwt.sign(payload, privateKey, {
      algorithm: 'RS256',
      expiresIn: '2 days',
    });

    const refreshToken = await jwt.sign(payload, privateKey, {
      algorithm: 'RS256',
      expiresIn: '7 days',
      // unique per token: same-second signs would otherwise give identical strings
      jwtid: randomUUID(),
    });

    return { accessToken, refreshToken };
  } catch (error) {}
};

/*
  1 - check x-client-id (userId) is present and valid
  2 - find keyStore of that user (none => logged out)
  3 - get access token from authorization header
  4 - verify access token with the user's publicKey
  5 - check token belongs to userId
  6 - attach keyStore and user to req, next()
*/
export const authentication = async (req: Request, res: Response, next: NextFunction) => {
  const userId = req.headers[HEADER.CLIENT_ID]?.toString();
  if (!userId || !Types.ObjectId.isValid(userId)) {
    throw new AuthFailureError('Invalid request');
  }

  const keyStore = await KeyTokenService.findByUserId(userId);
  if (!keyStore) {
    throw new AuthFailureError('Not found keyStore');
  }

  const accessToken = req.headers[HEADER.AUTHORIZATION]?.toString();
  if (!accessToken) {
    throw new AuthFailureError('Invalid request');
  }

  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(accessToken, keyStore.publicKey, { algorithms: ['RS256'] }) as JwtPayload;
  } catch {
    throw new AuthFailureError('Invalid token');
  }

  if (decoded.userId !== userId) {
    throw new AuthFailureError('Invalid userId');
  }

  req.keyStore = keyStore;
  req.user = decoded;
  return next();
};
