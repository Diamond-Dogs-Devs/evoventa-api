import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { envs } from './config/envs';
import { HttpCustomExceptionFilter } from './common/exceptions/HttpCustomExceptionFilter';
import { NextFunction, Request, Response } from 'express';
import {
  isAllowedOrigin,
  isServerSideOnboardingRequest,
} from './common/security/origin-policy';

async function bootstrap() {
  const logger = new Logger('Main-Gateway');

  const app = await NestFactory.create(AppModule);
  const production = envs.nodeEnv === 'production';

  app.use((request: Request, response: Response, next: NextFunction) => {
    if (
      !isServerSideOnboardingRequest(
        request.path,
        request.headers.origin,
        production,
      ) &&
      !isAllowedOrigin(request.headers.origin, envs.clientUrls, production)
    ) {
      return response.status(403).json({
        statusCode: 403,
        message: 'Origin not allowed',
        error: 'Forbidden',
      });
    }
    next();
  });

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin) return callback(null, false);
      if (isAllowedOrigin(origin, envs.clientUrls, production)) {
        return callback(null, true);
      }

      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  });

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.useGlobalFilters(new HttpCustomExceptionFilter());

  await app.listen(envs.port);

  logger.log(`Gateway running on port ${envs.port}`);
}

bootstrap().catch((error: unknown) => {
  Logger.error(error);
  process.exit(1);
});
