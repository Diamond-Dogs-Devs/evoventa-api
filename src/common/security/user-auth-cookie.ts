import type { CookieOptions } from 'express';

export const userAuthCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  maxAge: 1000 * 60 * 60 * 9,
  path: '/',
};
