/// <reference types="jest" />
import { NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { BusinessesService } from 'src/modules/businesses/businesses.service';
import { CreateBusinessDto } from 'src/modules/businesses/dto/create-business.dto';

describe('BusinessesService', () => {
  let service: BusinessesService;

  beforeEach(() => {
    service = Object.assign(Object.create(BusinessesService.prototype), {
      prospect: { findUnique: async () => null },
      business: {
        create: async () => null,
        count: async () => 0,
        findMany: async () => [],
        findFirst: async () => null,
        update: async () => null,
        delete: async () => null,
      },
      priceList: {
        findFirst: async () => ({ id: 'list-1' }),
        create: async () => ({ id: 'list-1' }),
      },
      $transaction: async (callback: (tx: unknown) => unknown) =>
        callback(service),
      $connect: async () => undefined,
      $disconnect: async () => undefined,
      logger: { log: () => undefined },
    }) as BusinessesService;
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await service.$disconnect();
  });

  it('[OK] creates a business owned by the authenticated prospect', async () => {
    jest
      .spyOn(service.prospect, 'findUnique')
      .mockResolvedValue({ id: 'prospect-1' } as never);
    const create = jest
      .spyOn(service.business, 'create')
      .mockResolvedValue({ id: 'business-1' } as never);
    await service.create('prospect-1', { name: 'Shop' });
    expect(create).toHaveBeenCalledWith({
      data: { name: 'Shop', prospectId: 'prospect-1' },
    });
  });

  it('[ERROR] rejects a business for a deleted prospect', async () => {
    jest.spyOn(service.prospect, 'findUnique').mockResolvedValue(null);
    const create = jest.spyOn(service.business, 'create');
    await expect(
      service.create('missing', { name: 'Shop' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(create).not.toHaveBeenCalled();
  });

  it('[OK] lists only the prospect businesses with search and pagination', async () => {
    const count = jest.spyOn(service.business, 'count').mockResolvedValue(12);
    const findMany = jest
      .spyOn(service.business, 'findMany')
      .mockResolvedValue([]);
    await expect(
      service.findAll('prospect-1', { page: 2, limit: 5, search: 'shop' }),
    ).resolves.toEqual({
      data: [],
      meta: { total: 12, page: 2, lastPage: 3 },
    });
    const where = {
      prospectId: 'prospect-1',
      name: { contains: 'shop', mode: 'insensitive' },
    };
    expect(count).toHaveBeenCalledWith({ where });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where, skip: 5, take: 5 }),
    );
  });

  it('[OK] lists only the prospect businesses without search', async () => {
    const count = jest.spyOn(service.business, 'count').mockResolvedValue(0);
    jest.spyOn(service.business, 'findMany').mockResolvedValue([]);
    await service.findAll('prospect-1', { page: 1, limit: 10 });
    expect(count).toHaveBeenCalledWith({ where: { prospectId: 'prospect-1' } });
  });

  it('[OK] reads a business by its owner and ID', async () => {
    const findFirst = jest
      .spyOn(service.business, 'findFirst')
      .mockResolvedValue({ id: 'business-1' } as never);
    await service.findOne('prospect-1', 'business-1');
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'business-1', prospectId: 'prospect-1' },
    });
  });

  it('[ERROR] hides another prospect business', async () => {
    jest.spyOn(service.business, 'findFirst').mockResolvedValue(null);
    await expect(
      service.findOne('prospect-2', 'business-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('[OK] updates a business only within its prospect', async () => {
    jest
      .spyOn(service.business, 'findFirst')
      .mockResolvedValue({ id: 'business-1' } as never);
    const update = jest
      .spyOn(service.business, 'update')
      .mockResolvedValue({ id: 'business-1' } as never);
    await service.update('prospect-1', 'business-1', { name: 'New' });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'business-1', prospectId: 'prospect-1' },
      data: { name: 'New' },
    });
  });

  it('[ERROR] cannot update another prospect business', async () => {
    jest.spyOn(service.business, 'findFirst').mockResolvedValue(null);
    const update = jest.spyOn(service.business, 'update');
    await expect(
      service.update('prospect-2', 'business-1', { name: 'New' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(update).not.toHaveBeenCalled();
  });

  it('[OK] deletes a business only within its prospect', async () => {
    jest
      .spyOn(service.business, 'findFirst')
      .mockResolvedValue({ id: 'business-1' } as never);
    const remove = jest
      .spyOn(service.business, 'delete')
      .mockResolvedValue({ id: 'business-1' } as never);
    await service.remove('prospect-1', 'business-1');
    expect(remove).toHaveBeenCalledWith({
      where: { id: 'business-1', prospectId: 'prospect-1' },
    });
  });

  it('[ERROR] cannot delete another prospect business', async () => {
    jest.spyOn(service.business, 'findFirst').mockResolvedValue(null);
    const remove = jest.spyOn(service.business, 'delete');
    await expect(
      service.remove('prospect-2', 'business-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(remove).not.toHaveBeenCalled();
  });

  it('[OK] connects the Prisma client on module initialization', async () => {
    const connect = jest.spyOn(service, '$connect').mockResolvedValue();
    await service.onModuleInit();
    expect(connect).toHaveBeenCalled();
  });

  it('[ERROR] validates required business fields', async () => {
    const dto = Object.assign(new CreateBusinessDto(), {
      name: '',
      employeeCount: 0,
    });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['name', 'employeeCount']),
    );
  });
});
