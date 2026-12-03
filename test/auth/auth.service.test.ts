import { describe, expect, mock, test } from 'bun:test';
import { HttpException } from '@nestjs/common';
import { AuthService } from 'src/modules/auth/auth.service';

describe('AuthService.verifyToken', () => {
  test('[OK] accepts a user token with identity claims', async () => {
    const verify = mock(() => ({ id: 'user-1', email: 'user@example.com', name: 'Ada' }));
    const service = Object.assign(Object.create(AuthService.prototype), {
      jwtService: { verify },
    }) as AuthService;

    await expect(service.verifyToken('user-jwt')).resolves.toEqual({
      id: 'user-1', email: 'user@example.com', name: 'Ada',
    });
  });

  test('[ERROR] rejects a prospect token in regular user routes', async () => {
    const service = Object.assign(Object.create(AuthService.prototype), {
      jwtService: { verify: () => ({ sub: 'prospect-1', type: 'prospect' }) },
    }) as AuthService;

    await expect(service.verifyToken('prospect-jwt')).rejects.toBeInstanceOf(HttpException);
  });
});
