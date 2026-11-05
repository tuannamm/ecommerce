import { NextFunction, Request, Response } from 'express';
import { AccessService } from '../services';
import { CREATED } from '../core/success.response';

export class AccessController {
  static signup = async (req: Request, res: Response, next: NextFunction) => {
    new CREATED({
      message: 'Registered OK',
      metadata: await AccessService.signup(req.body),
    }).send(res);
  };
}
