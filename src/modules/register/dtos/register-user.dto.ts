import { RoleList } from '@/modules/auth/enum/role.enum';
import { Role } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsMobilePhone,
  IsOptional,
  IsString,
  IsStrongPassword,
  IsUrl,
} from 'class-validator';

export class CreateProspectDto {
  @IsString()
  name!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsMobilePhone()
  telephone?: string;

  @IsOptional()
  @IsStrongPassword()
  password?: string;

  @IsEnum(RoleList, {
    message: `Possible role values are ${RoleList}`,
  })
  @IsOptional()
  role: Role = Role.ADMIN;

  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @IsOptional()
  @IsString()
  imagePublicId?: string;

  @IsOptional()
  @IsString()
  firebaseUid?: string;
}
