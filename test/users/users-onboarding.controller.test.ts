import { describe, expect, mock, test } from 'bun:test';
import { ForbiddenException } from '@nestjs/common';
import type { Response } from 'express';
import { userAuthCookieOptions } from 'src/common/security/user-auth-cookie';
import { UsersOnboardingController } from 'src/modules/users/users-onboarding.controller';
import { UsersService } from 'src/modules/users/users.service';
import type { ProspectRequest } from 'src/modules/register/guards/prospect-access.guard';

const dto = {
  name: 'Ada',
  email: 'ada@example.com',
  employeeNumber: 'EMP-1',
  telephone: '5512345678',
  password: 'Strong123!',
};

describe('UsersOnboardingController.complete', () => {
  test('[OK] replaces the prospect cookie with the user token', async () => {
    const result = { user: { id: 'user-1' }, access_token: 'user-jwt' };
    const completeProspectRegistration = mock(async () => result);
    const cookie = mock(() => undefined);
    const controller = new UsersOnboardingController({
      completeProspectRegistration,
    } as unknown as UsersService);

    await expect(
      controller.complete(
        { prospect: { id: 'prospect-1' } } as ProspectRequest,
        dto,
        { cookie } as unknown as Response,
      ),
    ).resolves.toEqual(result);

    expect(completeProspectRegistration).toHaveBeenCalledWith('prospect-1', dto);
    expect(cookie).toHaveBeenCalledWith(
      'access_token',
      'user-jwt',
      userAuthCookieOptions,
    );
  });

  test('[ERROR] does not replace the cookie when onboarding fails', async () => {
    const completeProspectRegistration = mock(async () => {
      throw new ForbiddenException('Prospect identity does not match');
    });
    const cookie = mock(() => undefined);
    const controller = new UsersOnboardingController({
      completeProspectRegistration,
    } as unknown as UsersService);

    await expect(
      controller.complete(
        { prospect: { id: 'prospect-1' } } as ProspectRequest,
        dto,
        { cookie } as unknown as Response,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(cookie).not.toHaveBeenCalled();
  });
});
