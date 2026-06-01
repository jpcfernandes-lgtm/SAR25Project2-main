import { NextFunction, Request, Response } from 'express';
import { expressjwt } from 'express-jwt';
import config from '../config/config';

export const authenticate = expressjwt({
  secret: config.jwtSecret,
  algorithms: ['HS256'],
  getToken: (req: Request) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }
    return undefined;
  }
});

export const handleJwtError = (err: unknown, req: Request, res: Response, next: NextFunction): void => {
  const authError = err as { name?: string };
  if (authError.name === 'UnauthorizedError') {
    res.status(401).json({
      status: 'error',
      message: 'Invalid token. Please log in again.'
    });
  } else {
    next(err);
  }
};