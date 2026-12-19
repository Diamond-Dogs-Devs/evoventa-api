import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { UsersModule } from './modules/users/users.module';
import { ProductsModule } from './modules/products/products.module';
import { OrdersModule } from './modules/orders/orders.module';
import { AuthModule } from './modules/auth/auth.module';
import { ClientsModule } from './modules/clients/clients.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { CloudinaryModule } from './modules/cloudinary/cloudinary.module';
import { CacheModule } from './modules/cache/cache.module';
import { FinancialModule } from './modules/finance/finance.module';
import { RegisterModule } from './modules/register/prospect.module';
import { BusinessesModule } from './modules/businesses/businesses.module';
import { PriceListsModule } from './modules/price-lists/price-lists.module';

@Module({
  imports: [
    UsersModule,
    ProductsModule,
    OrdersModule,
    AuthModule,
    ClientsModule,
    InventoryModule,
    CloudinaryModule,
    CacheModule,
    FinancialModule,
    RegisterModule,
    BusinessesModule,
    PriceListsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
