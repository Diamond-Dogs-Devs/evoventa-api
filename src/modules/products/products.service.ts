import {
  HttpStatus,
  HttpException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma, PrismaClient, Product } from '@prisma/client';

import { CacheService } from '../cache/cache.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';

import { ApiException, PaginationDto } from '../../common';
import { CreateProductDto, UpdateProductDto } from './dto';
import { normalizeBrand } from './helpers/normalize-brand';
import { ensureDefaultPriceList } from '../price-lists/helpers/default-price-list';
import { ProductPriceDto } from './dto/product-price.dto';

const pricesInclude = {
  prices: { select: { priceListId: true, price: true } },
} satisfies Prisma.ProductInclude;

type ProductWithPrices = Product & {
  prices: { priceListId: string; price: number }[];
};

@Injectable()
export class ProductsService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger('Products-Service');

  constructor(
    private readonly cloudinaryService: CloudinaryService,
    private readonly cacheService: CacheService,
  ) {
    super();
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Database connected');
  }

  async create(createProductDto: CreateProductDto, businessId: string) {
    try {
      const { barcode, sku } = createProductDto;
      const { prices, ...productData } = createProductDto;
      const brand =
        createProductDto.brand === undefined
          ? undefined
          : normalizeBrand(createProductDto.brand);

      if (barcode) {
        const existingBarcode = await this.product.findUnique({
          where: { businessId_barcode: { businessId, barcode } },
        });

        if (existingBarcode) {
          throw new HttpException(
            `Product with barcode "${barcode}" already exists`,
            HttpStatus.BAD_REQUEST,
          );
        }
      }

      if (sku) {
        const existingSku = await this.product.findUnique({
          where: { businessId_sku: { businessId, sku } },
        });

        if (existingSku) {
          throw new HttpException(
            `Product with SKU "${sku}" already exists`,
            HttpStatus.BAD_REQUEST,
          );
        }
      }

      const product = await this.$transaction(async (transaction) => {
        const product = await transaction.product.create({
          data: {
            ...productData,
            businessId,
            ...(brand !== undefined && { brand }),
          },
        });

        await this.addBrandToCatalog(transaction, businessId, product.brand);
        await this.savePrices(
          transaction,
          businessId,
          product.id,
          product.salePrice,
          prices,
        );

        return transaction.product.findUniqueOrThrow({
          where: { id: product.id },
          include: pricesInclude,
        });
      });

      return product;
    } catch (error) {
      if (createProductDto.imagePublicId) {
        try {
          await this.cloudinaryService.deleteImage(
            createProductDto.imagePublicId,
          );
        } catch (cloudinaryError) {
          this.logger.error('Cloudinary rollback failed', cloudinaryError);
        }
      }

      this.logger.error(error);

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException('Error creating product', HttpStatus.BAD_REQUEST);
    }
  }

  async findAll(paginationDto: PaginationDto, businessId: string) {
    const { page, limit, search } = paginationDto;

    const where = {
      businessId,
      isActive: true,
      OR: search
        ? [
            {
              barcode: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
            {
              sku: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
            {
              name: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
            {
              brand: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
          ]
        : undefined,
    };

    const totalPages = await this.product.count({
      where,
    });

    const lastPage = Math.ceil(totalPages / limit);

    return {
      data: await this.product.findMany({
        skip: (page - 1) * limit,
        take: limit,
        where,
        include: pricesInclude,
      }),
      meta: {
        total: totalPages,
        page: page,
        lastPage: lastPage,
      },
    };
  }

  async findBrands(businessId: string, search?: string) {
    return this.brand.findMany({
      where: {
        businessId,
        name: search
          ? { contains: search.trim(), mode: 'insensitive' }
          : undefined,
      },
      orderBy: { name: 'asc' },
      take: 10,
      select: {
        id: true,
        name: true,
      },
    });
  }

  async findOne(id: string, businessId: string): Promise<ProductWithPrices> {
    const cacheKey = `product:${businessId}:${id}`;
    const cachedProduct =
      await this.cacheService.get<ProductWithPrices>(cacheKey);

    if (cachedProduct) {
      return cachedProduct;
    }

    const product = await this.product.findFirst({
      where: {
        id,
        businessId,
        isActive: true,
      },
      include: pricesInclude,
    });

    if (!product) {
      throw new HttpException(
        `Product with id ${id} not found`,
        HttpStatus.BAD_REQUEST,
      );
    }

    await this.cacheService.set(cacheKey, product, 300);

    return product;
  }

  async update(
    id: string,
    updateProductDto: UpdateProductDto,
    businessId: string,
  ) {
    const cacheKey = `product:${businessId}:${id}`;
    const product = await this.findOne(id, businessId);
    const { prices, ...productData } = updateProductDto;
    const brand =
      updateProductDto.brand === undefined
        ? undefined
        : normalizeBrand(updateProductDto.brand);

    const oldImagePublicId = product.imagePublicId;
    const newImagePublicId = updateProductDto.imagePublicId;

    const hasNewImage =
      newImagePublicId && newImagePublicId !== oldImagePublicId;

    if (hasNewImage && oldImagePublicId) {
      try {
        await this.cloudinaryService.deleteImage(oldImagePublicId);
      } catch (err) {
        this.logger.error('Cloudinary delete failed', err);
      }
    }

    const updated = await this.$transaction(async (transaction) => {
      if (brand !== undefined) {
        await this.addBrandToCatalog(transaction, businessId, brand);
      }

      const saved = await transaction.product.update({
        where: { id, businessId },
        data: { ...productData, ...(brand !== undefined && { brand }) },
      });

      await this.savePrices(
        transaction,
        businessId,
        id,
        updateProductDto.salePrice === undefined ? undefined : saved.salePrice,
        prices,
      );

      return transaction.product.findUniqueOrThrow({
        where: { id },
        include: pricesInclude,
      });
    });

    await this.cacheService.del(cacheKey);

    return updated;
  }

  async remove(id: string, businessId: string) {
    const cacheKey = `product:${businessId}:${id}`;
    const product = await this.findOne(id, businessId);

    if (product.imagePublicId) {
      try {
        await this.cloudinaryService.deleteImage(product.imagePublicId);
      } catch (err) {
        this.logger.error('Cloudinary delete failed', err);
      }
    }

    const deleted = await this.product.update({
      where: { id, businessId },
      data: {
        isActive: false,
        imageUrl: null,
        imagePublicId: null,
      },
    });

    await this.cacheService.del(cacheKey);

    return deleted;
  }

  async validateProducts(ids: string[], businessId: string) {
    ids = Array.from(new Set(ids));

    const products = await this.product.findMany({
      where: {
        id: {
          in: ids,
        },
        businessId,
        isActive: true,
      },
    });

    if (products.length !== ids.length) {
      throw new HttpException(
        'Some products were not found',
        HttpStatus.BAD_REQUEST,
      );
    }

    return products;
  }

  private async addBrandToCatalog(
    transaction: Prisma.TransactionClient,
    businessId: string,
    name: string,
  ) {
    await transaction.brand.createMany({
      data: [{ businessId, name, normalizedName: name.toLowerCase() }],
      skipDuplicates: true,
    });
  }

  /**
   * Stores the product prices per list. The default list price is always
   * `salePrice`; the other lists come from `prices` (upsert, never removed).
   */
  private async savePrices(
    transaction: Prisma.TransactionClient,
    businessId: string,
    productId: string,
    salePrice: number | undefined,
    prices: ProductPriceDto[] = [],
  ) {
    if (salePrice === undefined && prices.length === 0) {
      return;
    }

    const defaultList = await ensureDefaultPriceList(transaction, businessId);
    const listIds = prices.map(({ priceListId }) => priceListId);

    if (new Set(listIds).size !== listIds.length) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        'PRICE_LIST_DUPLICATED',
        'Hay una lista repetida en los precios del producto.',
      );
    }

    if (listIds.includes(defaultList.id)) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        'DEFAULT_PRICE_LIST_IN_PRICES',
        'El precio de la lista predeterminada se define con el precio de venta.',
      );
    }

    const validLists = await transaction.priceList.count({
      where: { id: { in: listIds }, businessId, isActive: true },
    });

    if (validLists !== listIds.length) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        'PRICE_LIST_NOT_FOUND',
        'Alguna lista de precio no existe o está desactivada.',
      );
    }

    const rows = [
      ...(salePrice === undefined
        ? []
        : [{ priceListId: defaultList.id, price: salePrice }]),
      ...prices,
    ];

    for (const { priceListId, price } of rows) {
      await transaction.productPrice.upsert({
        where: { productId_priceListId: { productId, priceListId } },
        create: { productId, priceListId, price },
        update: { price },
      });
    }
  }
}
