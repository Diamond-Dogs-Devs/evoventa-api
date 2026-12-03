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
        findUnique: async () => null,
        update: async () => null,
        delete: async () => null,
      },
      $connect: async () => undefined,
      $disconnect: async () => undefined,
      logger: { log: () => undefined },
    }) as BusinessesService;
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await service.$disconnect();
  });

  it('[OK] creates a business for an existing prospect', async () => {
    const dto = { name: 'Shop', prospectId: 'prospect-1' };
    const business = { id: 'business-1', ...dto };
    jest
      .spyOn(service.prospect, 'findUnique')
      .mockResolvedValue({ id: 'prospect-1' } as never);
    const create = jest
      .spyOn(service.business, 'create')
      .mockResolvedValue(business as never);

    await expect(service.create(dto)).resolves.toEqual(business);
    expect(create).toHaveBeenCalledWith({ data: dto });
  });

  it('[ERROR] rejects a business with an unknown prospect', async () => {
    jest.spyOn(service.prospect, 'findUnique').mockResolvedValue(null);
    const create = jest.spyOn(service.business, 'create');

    await expect(
      service.create({ name: 'Shop', prospectId: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(create).not.toHaveBeenCalled();
  });

  it('[OK] lists businesses with search and pagination', async () => {
    const count = jest.spyOn(service.business, 'count').mockResolvedValue(12);
    const findMany = jest
      .spyOn(service.business, 'findMany')
      .mockResolvedValue([]);

    await expect(
      service.findAll({ page: 2, limit: 5, search: 'shop' }),
    ).resolves.toEqual({
      data: [],
      meta: { total: 12, page: 2, lastPage: 3 },
    });
    expect(count).toHaveBeenCalledWith({
      where: { name: { contains: 'shop', mode: 'insensitive' } },
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 5, take: 5 }),
    );
  });

  it('[OK] lists all businesses without a search term', async () => {
    const count = jest.spyOn(service.business, 'count').mockResolvedValue(0);
    jest.spyOn(service.business, 'findMany').mockResolvedValue([]);

    await service.findAll({ page: 1, limit: 10 });
    expect(count).toHaveBeenCalledWith({ where: {} });
  });

  it('[OK] connects the Prisma client on module initialization', async () => {
    const connect = jest.spyOn(service, '$connect').mockResolvedValue();
    await service.onModuleInit();
    expect(connect).toHaveBeenCalled();
  });

  it('[ERROR] reports a missing business', async () => {
    jest.spyOn(service.business, 'findUnique').mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('[OK] updates a business and its prospect', async () => {
    jest
      .spyOn(service.business, 'findUnique')
      .mockResolvedValue({ id: 'business-1' } as never);
    jest
      .spyOn(service.prospect, 'findUnique')
      .mockResolvedValue({ id: 'prospect-2' } as never);
    const update = jest
      .spyOn(service.business, 'update')
      .mockResolvedValue({
        id: 'business-1',
        prospectId: 'prospect-2',
      } as never);

    await service.update('business-1', { prospectId: 'prospect-2' });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'business-1' },
      data: { prospectId: 'prospect-2' },
    });
  });

  it('[OK] updates business details without changing the prospect', async () => {
    jest
      .spyOn(service.business, 'findUnique')
      .mockResolvedValue({ id: 'business-1' } as never);
    const findProspect = jest.spyOn(service.prospect, 'findUnique');
    const update = jest
      .spyOn(service.business, 'update')
      .mockResolvedValue({ id: 'business-1', name: 'New' } as never);

    await service.update('business-1', { name: 'New' });
    expect(findProspect).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({
      where: { id: 'business-1' },
      data: { name: 'New' },
    });
  });

  it('[ERROR] rejects an update to an unknown prospect', async () => {
    jest
      .spyOn(service.business, 'findUnique')
      .mockResolvedValue({ id: 'business-1' } as never);
    jest.spyOn(service.prospect, 'findUnique').mockResolvedValue(null);
    const update = jest.spyOn(service.business, 'update');

    await expect(
      service.update('business-1', { prospectId: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(update).not.toHaveBeenCalled();
  });

  it('[OK] deletes an existing business', async () => {
    jest
      .spyOn(service.business, 'findUnique')
      .mockResolvedValue({ id: 'business-1' } as never);
    const remove = jest
      .spyOn(service.business, 'delete')
      .mockResolvedValue({ id: 'business-1' } as never);

    await service.remove('business-1');
    expect(remove).toHaveBeenCalledWith({ where: { id: 'business-1' } });
  });

  it('[ERROR] validates required fields and employee count', async () => {
    const dto = Object.assign(new CreateBusinessDto(), {
      name: '',
      prospectId: '',
      employeeCount: 0,
    });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['name', 'prospectId', 'employeeCount']),
    );
  });
});
