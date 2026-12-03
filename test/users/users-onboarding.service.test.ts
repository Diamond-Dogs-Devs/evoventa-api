import { describe, expect, mock, test } from 'bun:test';
import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { UsersService } from 'src/modules/users/users.service';

const dto = {
  name: 'Ada',
  email: 'ada@example.com',
  employeeNumber: 'EMP-1',
  telephone: '5512345678',
  password: 'Strong123!',
};

function setup() {
  const findUnique = mock(async () => ({ email: dto.email }));
  const count = mock(async () => 1);
  const create = mock(async () => ({
    id: 'user-1',
    name: dto.name,
    email: dto.email,
    role: Role.ADMIN,
  }));
  const signJWT = mock(async () => 'user-jwt');
  const service = Object.assign(Object.create(UsersService.prototype), {
    prospect: { findUnique },
    business: { count },
    create,
    authService: { signJWT },
  }) as UsersService;
  return { service, findUnique, count, create, signJWT };
}

describe('UsersService.completeProspectRegistration', () => {
  test('[OK] creates an admin user after business registration', async () => {
    const { service, create, signJWT } = setup();
    await expect(service.completeProspectRegistration('prospect-1', dto)).resolves.toEqual({
      user: { id: 'user-1', name: dto.name, email: dto.email, role: Role.ADMIN },
      access_token: 'user-jwt',
    });
    expect(create).toHaveBeenCalledWith({ ...dto, role: Role.ADMIN });
    expect(signJWT).toHaveBeenCalledWith({
      id: 'user-1', email: dto.email, name: dto.name, role: Role.ADMIN,
    });
  });

  test('[ERROR] rejects a different email than the prospect', async () => {
    const { service, create } = setup();
    await expect(service.completeProspectRegistration('prospect-1', {
      ...dto, email: 'other@example.com',
    })).rejects.toBeInstanceOf(ForbiddenException);
    expect(create).not.toHaveBeenCalled();
  });

  test('[ERROR] rejects onboarding before business registration', async () => {
    const { service, count, create } = setup();
    count.mockResolvedValue(0);
    await expect(service.completeProspectRegistration('prospect-1', dto)).rejects.toBeInstanceOf(ForbiddenException);
    expect(create).not.toHaveBeenCalled();
  });

  test('[ERROR] rejects a removed prospect', async () => {
    const { service, findUnique, create } = setup();
    findUnique.mockResolvedValue(null as never);
    await expect(service.completeProspectRegistration('prospect-1', dto)).rejects.toBeInstanceOf(ForbiddenException);
    expect(create).not.toHaveBeenCalled();
  });
});
