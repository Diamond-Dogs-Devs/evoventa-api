import * as joi from 'joi';
import 'dotenv/config';
import dotenv from 'dotenv';

dotenv.config();

interface EnvVars {
  NODE_ENV: 'development' | 'test' | 'production';
  BIND_ADDRESS?: string;
  PORT: number;
  CLIENT_URLS: string[];
  DATABASE_URL: string;
  JWT_SECRET: string;
  CLOUDINARY_CLOUD_NAME: string;
  CLOUDINARY_API_KEY: string;
  CLOUDINARY_API_SECRET: string;
  REDIS_URL: string;
}

const envsSchema = joi
  .object({
    NODE_ENV: joi
      .string()
      .valid('development', 'test', 'production')
      .default('development'),
    BIND_ADDRESS: joi.string().ip(),
    PORT: joi.number().required(),
    CLIENT_URLS: joi.array().items(joi.string()).required(),
    DATABASE_URL: joi.string().required(),
    JWT_SECRET: joi.string().required(),
    CLOUDINARY_CLOUD_NAME: joi.string().required(),
    CLOUDINARY_API_KEY: joi.string().required(),
    CLOUDINARY_API_SECRET: joi.string().required(),
    REDIS_URL: joi.string().required(),
  })
  .unknown(true);

const { error, value } = envsSchema.validate({
  ...process.env,
  CLIENT_URLS: process.env.CLIENT_URLS?.split(','),
});

if (error) {
  throw new Error(`Config validation error: ${error.message}`);
}

const envVars: EnvVars = value;

export const envs = {
  nodeEnv: envVars.NODE_ENV,
  bindAddress: envVars.BIND_ADDRESS,
  port: envVars.PORT,
  clientUrls: envVars.CLIENT_URLS,
  databaseUrl: envVars.DATABASE_URL,
  jwtKey: envVars.JWT_SECRET,
  cloudinaryCloudName: envVars.CLOUDINARY_CLOUD_NAME,
  cloudinaryApiKey: envVars.CLOUDINARY_API_KEY,
  cloudinaryApiSecret: envVars.CLOUDINARY_API_SECRET,
  redisUrl: envVars.REDIS_URL,
};
