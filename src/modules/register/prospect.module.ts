import { Module } from '@nestjs/common';
import { ProspectController } from './prospect.controller';
import { ProspectService } from './prospect.service';

@Module({
  imports: [],
  controllers: [ProspectController],
  providers: [ProspectService],
})
export class RegisterModule {}
