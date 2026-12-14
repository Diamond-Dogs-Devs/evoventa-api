import { afterAll, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const workflow = Bun.YAML.parse(
  readFileSync('.github/workflows/ci.yml', 'utf8'),
) as {
  jobs: { deploy: { steps: { run?: string; env?: Record<string, string> }[] } };
};

test('[OK] deployment reads VPS settings from GitHub secrets', () => {
  const env = workflow.jobs.deploy.steps.find(
    (step) => step.env?.VPS_HOST,
  )?.env;
  const expected = {
    VPS_HOST: '${{ secrets.VPS_HOST }}',
    VPS_USER: '${{ secrets.VPS_USER }}',
    VPS_PORT: "${{ secrets.VPS_PORT || '22' }}",
    VPS_SSH_KEY: '${{ secrets.VPS_SSH_KEY }}',
  };
  for (const [name, reference] of Object.entries(expected)) {
    expect(env?.[name] === reference).toBe(true);
  }
});

const home = mkdtempSync(join(tmpdir(), 'evoventa-ssh-'));
const keyPath = join(home, 'test_key');
afterAll(() => rmSync(home, { recursive: true, force: true }));

function runDeploy(key: string) {
  const script = workflow.jobs.deploy.steps.map((step) => step.run).join('\n');
  return Bun.spawnSync(
    ['bash', '-ec', `ssh() { echo 'ssh called'; }\n${script}`],
    {
      env: {
        PATH: process.env.PATH,
        HOME: home,
        REVISION: 'a'.repeat(40),
        VPS_HOST: 'example.invalid',
        VPS_PORT: '22',
        VPS_USER: 'ubuntu',
        VPS_SSH_KEY: key,
      },
    },
  );
}

test('[OK] prepares a multiline SSH key before connecting', () => {
  const key = Bun.spawnSync([
    'ssh-keygen',
    '-q',
    '-t',
    'ed25519',
    '-N',
    '',
    '-f',
    keyPath,
  ]);
  expect(key.exitCode).toBe(0);
  const result = runDeploy(
    readFileSync(keyPath, 'utf8').replaceAll('\n', '\r\n'),
  );
  expect(result.exitCode).toBe(0);
  expect(result.stdout.toString().trim()).toBe('ssh called');
});

test('[ERROR] rejects a malformed key before connecting', () => {
  const result = runDeploy('invalid key');
  expect(result.exitCode).toBe(1);
  expect(result.stdout.toString()).toContain('::error::VPS_SSH_KEY');
  expect(result.stdout.toString()).not.toContain('ssh called');
});
