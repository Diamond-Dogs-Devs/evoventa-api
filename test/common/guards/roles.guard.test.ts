import 'reflect-metadata';
import { expect, test } from 'bun:test';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from 'src/common/guards/roles.guard';

const contextFor = (user?: { role: string }) =>
  ({
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

const guardRequiring = (roles?: string[]) => {
  const reflector = {
    getAllAndOverride: () => roles,
  } as unknown as Reflector;
  return new RolesGuard(reflector);
};

test('[OK] allows any user when no role is required', () => {
  expect(guardRequiring(undefined).canActivate(contextFor())).toBe(true);
  expect(guardRequiring([]).canActivate(contextFor({ role: 'USER' }))).toBe(
    true,
  );
});

test('[OK] allows a user with a required role', () => {
  expect(
    guardRequiring(['ADMIN']).canActivate(contextFor({ role: 'ADMIN' })),
  ).toBe(true);
});

test('[ERROR] a user without the role gets a 403 with a Spanish message', () => {
  try {
    guardRequiring(['ADMIN']).canActivate(contextFor({ role: 'USER' }));
    throw new Error('should have thrown');
  } catch (error) {
    const body = (error as { getResponse: () => unknown }).getResponse();
    expect(body).toEqual({
      statusCode: 403,
      code: 'FORBIDDEN',
      message:
        'No tienes permisos para realizar esta acción. Solo un administrador puede hacerlo.',
    });
  }
});

test('[ERROR] a request without user is rejected with 403', () => {
  expect(() => guardRequiring(['ADMIN']).canActivate(contextFor())).toThrow(
    'No tienes permisos',
  );
});
