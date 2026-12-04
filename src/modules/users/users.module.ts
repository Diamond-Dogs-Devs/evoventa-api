import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CacheModule } from '../cache/cache.module';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { UsersOnboardingController } from './users-onboarding.controller';
import { RegisterModule } from '../register/prospect.module';

@Module({
  imports: [AuthModule, CloudinaryModule, CacheModule, RegisterModule],
  controllers: [UsersController, UsersOnboardingController],
  providers: [UsersService],
})
export class UsersModule {}
