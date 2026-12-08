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
  const findBusiness = mock(async () => ({ id: 'business-1' }));
  const create = mock(async () => ({
    id: 'user-1',
    name: dto.name,
    email: dto.email,
    role: Role.ADMIN,
  }));
  const signJWT = mock(async () => 'user-jwt');
  const service = Object.assign(Object.create(UsersService.prototype), {
    prospect: { findUnique },
    business: { findFirst: findBusiness },
    create,
    authService: { signJWT },
  }) as UsersService;
  return { service, findUnique, findBusiness, create, signJWT };
}

describe('UsersService.completeProspectRegistration', () => {
  test('[OK] creates an admin user after business registration', async () => {
    const { service, findBusiness, create, signJWT } = setup();
    await expect(
      service.completeProspectRegistration('prospect-1', dto),
    ).resolves.toEqual({
      user: {
        id: 'user-1',
        name: dto.name,
        email: dto.email,
        role: Role.ADMIN,
      },
      access_token: 'user-jwt',
    });
    expect(findBusiness).toHaveBeenCalledWith({
      where: { prospectId: 'prospect-1' },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });
    expect(create).toHaveBeenCalledWith(
      { ...dto, role: Role.ADMIN },
      'business-1',
    );
    expect(signJWT).toHaveBeenCalledWith({
      id: 'user-1',
      email: dto.email,
      name: dto.name,
      role: Role.ADMIN,
      businessId: 'business-1',
    });
  });

  test('[ERROR] rejects a different email than the prospect', async () => {
    const { service, create } = setup();
    await expect(
      service.completeProspectRegistration('prospect-1', {
        ...dto,
        email: 'other@example.com',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(create).not.toHaveBeenCalled();
  });

  test('[ERROR] rejects onboarding before business registration', async () => {
    const { service, findBusiness, create } = setup();
    findBusiness.mockResolvedValue(null as never);
    await expect(
      service.completeProspectRegistration('prospect-1', dto),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(create).not.toHaveBeenCalled();
  });

  test('[ERROR] rejects a removed prospect', async () => {
    const { service, findUnique, create } = setup();
    findUnique.mockResolvedValue(null as never);
    await expect(
      service.completeProspectRegistration('prospect-1', dto),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(create).not.toHaveBeenCalled();
  });
});
