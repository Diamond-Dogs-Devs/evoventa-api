import { expect, mock, test } from 'bun:test';
import { Role } from '@prisma/client';
import { UsersService } from 'src/modules/users/users.service';

const businessId = 'business-1';
const dto = {
  name: 'Ada',
  email: 'ada@example.com',
  employeeNumber: 'EMP-1',
  telephone: '5512345678',
  password: 'Strong123!',
  role: Role.USER,
};

function setup() {
  const findUnique = mock(async () => null);
  const findFirst = mock(async () => null);
  const findMany = mock(async () => []);
  const count = mock(async () => 0);
  const create = mock(async () => ({ id: 'user-1' }));
  const get = mock(async () => null);
  const service = Object.assign(Object.create(UsersService.prototype), {
    user: { findUnique, findFirst, findMany, count, create },
    cacheService: { get },
  }) as UsersService;
  return { service, findUnique, findFirst, findMany, count, create, get };
}

test('[OK] creates users with the business and a scoped employee number', async () => {
  const { service, findUnique, create } = setup();
  await service.create(dto, businessId);
  expect(findUnique).toHaveBeenCalledWith({
    where: {
      businessId_employeeNumber: {
        businessId,
        employeeNumber: dto.employeeNumber,
      },
    },
  });
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({ businessId, email: dto.email }),
    }),
  );
});

test('[OK] scopes rows and totals to the business and excludes passwords', async () => {
  const { service, count, findMany } = setup();
  await service.findAll({ page: 1, limit: 10, search: 'Ada' }, businessId);
  const where = expect.objectContaining({ businessId, isActive: true });
  expect(count).toHaveBeenCalledWith({ where });
  expect(findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where,
      select: expect.not.objectContaining({ password: true }),
    }),
  );
});

test('[ERROR] rejects user lookups by email and ID across businesses', async () => {
  const { service, findUnique, findFirst, get } = setup();
  await expect(service.findByEmail(dto.email, businessId)).rejects.toThrow(
    'User not found',
  );
  await expect(service.findOne('user-1', businessId)).rejects.toThrow(
    'not found',
  );
  expect(findUnique).toHaveBeenCalledWith(
    expect.objectContaining({ where: { email: dto.email, businessId } }),
  );
  expect(findFirst).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id: 'user-1', businessId, isActive: true },
    }),
  );
  expect(get).toHaveBeenCalledWith('user:business-1:user-1');
});

test('[OK] scopes user edits and deactivation to the business and invalidates its cache', async () => {
  const { service } = setup();
  const user = { id: 'user-1', businessId, imagePublicId: 'old' };
  const update = mock(async () => user);
  const deleteImage = mock(async () => undefined);
  const del = mock(async () => undefined);
  Object.assign(service, {
    user: { update },
    cacheService: { get: async () => user, del },
    cloudinaryService: { deleteImage },
  });

  await service.update(user.id, { imagePublicId: 'new' }, businessId);
  await service.remove(user.id, businessId);

  const where = { id: user.id, businessId };
  expect(update).toHaveBeenNthCalledWith(
    1,
    expect.objectContaining({ where, data: { imagePublicId: 'new' } }),
  );
  expect(update).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({
      where,
      data: { isActive: false, imageUrl: null, imagePublicId: null },
    }),
  );
  expect(deleteImage).toHaveBeenCalledWith('old');
  expect(del).toHaveBeenCalledWith('user:business-1:user-1');
});
