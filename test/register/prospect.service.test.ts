import { describe, expect, mock, test } from 'bun:test';
import { AuthProvider } from '@prisma/client';
import { ForbiddenException, HttpException } from '@nestjs/common';
import { ProspectService } from 'src/modules/register/prospect.service';

function setup() {
  const findUnique = mock(async () => null as unknown);
  const findUser = mock(async () => null as unknown);
  const create = mock(async () => ({
    id: 'prospect-1',
    name: 'Ada',
    email: 'ada@example.com',
    password: 'hash',
  }));
  const signAsync = mock(async () => 'signed-jwt');
  const verifyAsync = mock(async () => ({ sub: 'prospect-1', type: 'prospect' }));
  const service = Object.assign(Object.create(ProspectService.prototype), {
    prospect: { findUnique, create },
    user: { findUnique: findUser },
    jwtService: { signAsync, verifyAsync },
    logger: { error: () => undefined },
  }) as ProspectService;
  return { service, findUnique, findUser, create, signAsync, verifyAsync };
}

describe('ProspectService access token flow', () => {
  test('[OK] returns an access token without the prospect password after LOCAL registration', async () => {
    const { service, create, signAsync } = setup();
    const response = await service.register(AuthProvider.LOCAL, {
      name: 'Ada', email: 'ada@example.com', password: 'Strong123!',
    });
    expect(response).toEqual({
      prospect: { id: 'prospect-1', name: 'Ada', email: 'ada@example.com' },
      access_token: 'signed-jwt',
    });
    expect(create.mock.calls[0]?.[0].data).not.toHaveProperty('password');
    expect(signAsync).toHaveBeenCalledWith({ sub: 'prospect-1', type: 'prospect' });
  });

  test('[ERROR] refuses GOOGLE registration without provider verification', async () => {
    const { service, create } = setup();
    await expect(service.register(AuthProvider.GOOGLE, {
      name: 'Ada', email: 'ada@example.com',
    })).rejects.toBeInstanceOf(HttpException);
    expect(create).not.toHaveBeenCalled();
  });

  test('[ERROR] rejects duplicate prospect email', async () => {
    const { service, findUnique, create } = setup();
    findUnique.mockResolvedValue({ id: 'existing' });
    await expect(service.register(AuthProvider.LOCAL, {
      name: 'Ada', email: 'ada@example.com', password: 'Strong123!',
    })).rejects.toBeInstanceOf(HttpException);
    expect(create).not.toHaveBeenCalled();
  });

  test('[ERROR] rejects an email already registered as a user', async () => {
    const { service, findUser, create } = setup();
    findUser.mockResolvedValue({ id: 'user-1' });
    await expect(service.register(AuthProvider.LOCAL, {
      name: 'Ada', email: 'ada@example.com', password: 'Strong123!',
    })).rejects.toBeInstanceOf(HttpException);
    expect(create).not.toHaveBeenCalled();
  });

  test('[OK] registers a LOCAL prospect without a password', async () => {
    const { service, create } = setup();
    const contact = { name: 'Ada', email: 'ada@example.com', telephone: '+525512345678' };
    const response = await service.register(AuthProvider.LOCAL, contact);
    expect(create).toHaveBeenCalledWith({
      data: { ...contact, authProvider: AuthProvider.LOCAL },
    });
    expect(response.access_token).toBe('signed-jwt');
    expect(response.prospect).not.toHaveProperty('password');
  });

  test('[OK] verifies prospect token and existing prospect', async () => {
    const { service, findUnique } = setup();
    findUnique.mockResolvedValue({ id: 'prospect-1' });
    await expect(service.verifyAccessToken('signed-jwt')).resolves.toEqual({ id: 'prospect-1' });
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'prospect-1' }, select: { id: true } });
  });

  test('[ERROR] rejects a regular user token', async () => {
    const { service, verifyAsync } = setup();
    verifyAsync.mockResolvedValue({ id: 'user-1', email: 'user@example.com' });
    await expect(service.verifyAccessToken('user-jwt')).rejects.toBeInstanceOf(ForbiddenException);
  });

  test('[ERROR] rejects expired or invalid tokens', async () => {
    const { service, verifyAsync } = setup();
    verifyAsync.mockRejectedValue(new Error('expired'));
    await expect(service.verifyAccessToken('expired-jwt')).rejects.toBeInstanceOf(ForbiddenException);
  });

  test('[ERROR] rejects a token for a deleted prospect', async () => {
    const { service } = setup();
    await expect(service.verifyAccessToken('signed-jwt')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
