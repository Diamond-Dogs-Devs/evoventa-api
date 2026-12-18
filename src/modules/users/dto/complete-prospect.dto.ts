import { OmitType } from '@nestjs/mapped-types';
import { CreateUserDto } from './create-user.dto';

export class CompleteProspectDto extends OmitType(CreateUserDto, [
  'role',
  'name',
  'telephone',
] as const) {}
