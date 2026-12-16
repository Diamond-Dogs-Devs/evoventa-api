import { expect, mock, test } from 'bun:test';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from 'src/modules/auth/auth.service';
import { BusinessesService } from 'src/modules/businesses/businesses.service';

const identity = {
  id: 'user-1',
  email: 'legacy@example.com',
  name: 'Ada',
  telephone: '5551234567',
};

test('[OK] validates a registration token for an active user without a business', async () => {
  const findUnique = mock(async () => identity);
  const service = Object.assign(Object.create(AuthService.prototype), {
    jwtService: {
      verify: () => ({ sub: identity.id, type: 'business_registration' }),
    },
    user: { findUnique },
  }) as AuthService;

  await expect(
    service.verifyBusinessRegistrationToken('registration'),
  ).resolves.toEqual(identity);
  expect(findUnique).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id: identity.id, isActive: true, businessId: null },
    }),
  );
});

test('[ERROR] rejects a prospect token for legacy registration', async () => {
  const service = Object.assign(Object.create(AuthService.prototype), {
    jwtService: { verify: () => ({ sub: 'prospect-1', type: 'prospect' }) },
  }) as AuthService;

  await expect(
    service.verifyBusinessRegistrationToken('prospect'),
  ).rejects.toBeInstanceOf(UnauthorizedException);
});

function setupRegistration(count: number) {
  const user = { ...identity, businessId: 'business-1' };
  const business = { id: 'business-1' };
  const tx = {
    prospect: { upsert: mock(async () => ({ id: 'prospect-1' })) },
    business: { create: mock(async () => business) },
    priceList: {
      findFirst: mock(async () => ({ id: 'list-1' })),
      create: mock(async () => ({ id: 'list-1' })),
    },
    user: {
      updateMany: mock(async () => ({ count })),
      findUniqueOrThrow: mock(async () => user),
    },
  };
  const service = Object.assign(Object.create(BusinessesService.prototype), {
    $transaction: (run: (client: typeof tx) => unknown) => run(tx),
  }) as BusinessesService;
  return { service, tx, business, user };
}

test('[OK] creates a business and links the authenticated legacy user in one transaction', async () => {
  const { service, tx, business, user } = setupRegistration(1);
  const dto = { name: 'Tienda', employeeCount: 3 };

  await expect(service.completeRegistration(identity, dto)).resolves.toEqual({
    business,
    user,
  });
  expect(tx.business.create).toHaveBeenCalledWith({
    data: { ...dto, prospectId: 'prospect-1' },
  });
  expect(tx.user.updateMany).toHaveBeenCalledWith({
    where: {
      id: identity.id,
      email: identity.email,
      isActive: true,
      businessId: null,
    },
    data: { businessId: 'business-1' },
  });
});

test('[ERROR] aborts the transaction if the account is already linked', async () => {
  const { service, tx } = setupRegistration(0);

  await expect(
    service.completeRegistration(identity, { name: 'Tienda' }),
  ).rejects.toBeInstanceOf(ConflictException);
  expect(tx.user.findUniqueOrThrow).not.toHaveBeenCalled();
});
