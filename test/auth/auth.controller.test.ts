import { expect, mock, test } from 'bun:test';
import type { Response } from 'express';
import { userAuthCookieOptions } from 'src/common/security/user-auth-cookie';
import { AuthController } from 'src/modules/auth/auth.controller';
import type { AuthService } from 'src/modules/auth/auth.service';

const credentials = { email: 'ada@example.com', password: 'Strong123!' };

function setup(result: Awaited<ReturnType<AuthService['loginUser']>>) {
  const controller = new AuthController({
    loginUser: async () => result,
  } as AuthService);
  const status = mock(() => undefined);
  const cookie = mock(() => undefined);
  const response = { status, cookie } as unknown as Response;
  return { controller, response, status, cookie };
}

test('[OK] returns the business registration signal without issuing a session cookie', async () => {
  const result = {
    requiresBusinessRegistration: true,
    token: 'business-registration-jwt',
  } as const;
  const { controller, response, status, cookie } = setup(result);

  await expect(controller.loginUser(credentials, response)).resolves.toEqual(
    result,
  );
  expect(status).toHaveBeenCalledWith(200);
  expect(cookie).not.toHaveBeenCalled();
});

test('[OK] sets the session cookie when login returns a token', async () => {
  const result = {
    user: {
      id: 'user-1',
      employeeNumber: null,
      email: credentials.email,
      name: 'Ada',
      telephone: '5512345678',
      role: 'USER' as const,
      imageUrl: null,
      imagePublicId: null,
      isActive: true,
      businessId: 'business-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    token: 'user-jwt',
  };
  const { controller, response, status, cookie } = setup(result);

  await expect(controller.loginUser(credentials, response)).resolves.toEqual(
    result,
  );
  expect(status).toHaveBeenCalledWith(200);
  expect(cookie).toHaveBeenCalledWith(
    'access_token',
    result.token,
    userAuthCookieOptions,
  );
});
