import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const { services } = Bun.YAML.parse(
  readFileSync('docker-compose.prod.yml', 'utf8'),
) as {
  services: Record<
    string,
    {
      network_mode: string;
      environment: string[];
      restart: string;
      healthcheck: { test: string[] };
    }
  >;
};
const api = services['evoventa-api'];

test('[OK] API and migrations reach the VPS loopback while Nest listens locally', () => {
  expect(services.migrate.network_mode).toBe('host');
  expect(api.network_mode).toBe('host');
  expect(api.environment).toContain('BIND_ADDRESS=127.0.0.1');
  expect(api.restart).toBe('unless-stopped');
});

for (const [status, exitCode] of [
  ['ok', 0],
  ['down', 1],
] as const) {
  test(`[${exitCode ? 'ERROR' : 'OK'}] production healthcheck handles API status ${status}`, () => {
    const [, runtime, flag, script] = api.healthcheck.test;
    expect(runtime).toBe('bun');
    const result = Bun.spawnSync(
      [
        process.execPath,
        flag,
        `
      globalThis.fetch = async url => {
        if (url !== 'http://127.0.0.1:3000/api') throw new Error('Unexpected URL');
        return Response.json({status: '${status}'});
      };
      ${script}
    `,
      ],
      { env: { PORT: '3000' } },
    );
    expect(result.exitCode).toBe(exitCode);
  });
}
