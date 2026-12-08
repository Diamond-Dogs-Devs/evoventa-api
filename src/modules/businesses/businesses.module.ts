import { Module } from '@nestjs/common';
import { BusinessesController } from './businesses.controller';
import { BusinessesService } from './businesses.service';
import { AuthModule } from '../auth/auth.module';
import { BusinessCreationGuard } from './guards/business-creation.guard';
import { RegisterModule } from '../register/prospect.module';

@Module({
  imports: [RegisterModule, AuthModule],
  controllers: [BusinessesController],
  providers: [BusinessesService, BusinessCreationGuard],
})
export class BusinessesModule {}
