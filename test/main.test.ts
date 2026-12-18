import { expect, mock, spyOn, test } from 'bun:test';
import { NestFactory } from '@nestjs/core';
import { envs } from '../src/config/envs';

test('[OK] inicia la API con el prefijo api y la dirección configurada', async () => {
  const listen = mock(async () => {});
  const setGlobalPrefix = mock(() => {});
  const app = {
    use() {},
    enableCors() {},
    useGlobalPipes() {},
    useGlobalFilters() {},
    setGlobalPrefix,
    listen,
  };
  const create = spyOn(NestFactory, 'create').mockResolvedValue(
    app as unknown as Awaited<ReturnType<typeof NestFactory.create>>,
  );
  const previous = envs.bindAddress;
  try {
    envs.bindAddress = '127.0.0.1';
    mock.module('../src/app.module', () => ({ AppModule: class {} }));
    await import('../src/main');
    expect(setGlobalPrefix).toHaveBeenCalledWith('api');
    expect(listen).toHaveBeenCalledWith(envs.port, '127.0.0.1');
  } finally {
    envs.bindAddress = previous;
    create.mockRestore();
  }
});
