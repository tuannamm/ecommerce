import { NextFunction, Request, Response } from 'express';
import { AccessService } from '../services';
import { CREATED, SuccessResponse } from '../core/success.response';

export class AccessController {
  static login = async (req: Request, res: Response, next: NextFunction) => {
    new SuccessResponse({
      message: 'Login success',
      metadata: await AccessService.login(req.body),
    }).send(res);
  };

  static signup = async (req: Request, res: Response, next: NextFunction) => {
    new CREATED({
      message: 'Registered OK',
      metadata: await AccessService.signup(req.body),
    }).send(res);
  };
}
