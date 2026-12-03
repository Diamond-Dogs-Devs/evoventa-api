import { Module } from '@nestjs/common';
import { ProspectController } from './prospect.controller';
import { ProspectService } from './prospect.service';
import { AuthModule } from '../auth/auth.module';
import { ProspectAccessGuard } from './guards/prospect-access.guard';

@Module({
  imports: [AuthModule],
  controllers: [ProspectController],
  providers: [ProspectService, ProspectAccessGuard],
  exports: [ProspectService, ProspectAccessGuard],
})
export class RegisterModule {}
