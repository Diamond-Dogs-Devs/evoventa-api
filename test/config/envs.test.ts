import { expect, test } from 'bun:test';

function loadConfig(address: string) {
  return Bun.spawnSync(
    [
      process.execPath,
      '--no-env-file',
      '-e',
      `
      import { envs } from './src/config/envs';
      console.log(JSON.stringify([envs.bindAddress, envs.port, envs.clientUrls]));
    `,
    ],
    {
      env: {
        BIND_ADDRESS: address,
        PORT: '3000',
        CLIENT_URLS: 'https://one.example,https://two.example',
        DATABASE_URL: 'postgresql://localhost/test',
        JWT_SECRET: 'test',
        CLOUDINARY_CLOUD_NAME: 'test',
        CLOUDINARY_API_KEY: 'test',
        CLOUDINARY_API_SECRET: 'test',
        REDIS_URL: 'redis://localhost',
        DOTENV_CONFIG_QUIET: 'true',
      },
    },
  );
}

test('[OK] valida la IP de escucha y convierte el puerto y los orígenes', () => {
  const result = loadConfig('127.0.0.1');
  expect(result.exitCode).toBe(0);
  expect(
    JSON.parse(result.stdout.toString().trim().split('\n').pop()!),
  ).toEqual([
    '127.0.0.1',
    3000,
    ['https://one.example', 'https://two.example'],
  ]);
});

test('[ERROR] rechaza una dirección de escucha inválida', () => {
  const result = loadConfig('invalid');
  expect(result.exitCode).toBe(1);
  expect(result.stderr.toString()).toContain(
    'Config validation error: "BIND_ADDRESS"',
  );
});
