import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const workflow = Bun.YAML.parse(
  readFileSync('.github/workflows/ci.yml', 'utf8'),
) as {
  jobs: Record<
    'check-ssh' | 'deploy',
    {
      environment: string;
      needs?: string;
      steps: { run?: string; env?: Record<string, string> }[];
    }
  >;
};

test('[OK] SSH checks and deployments use the PROD environment', () => {
  expect(workflow.jobs['check-ssh'].environment).toBe('PROD');
  expect(workflow.jobs.deploy.environment).toBe('PROD');
});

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

function runDeploy(key: string, deploy = false, sshStatus = 0) {
  const job = deploy ? 'deploy' : 'check-ssh';
  const script = workflow.jobs[job].steps
    .map((step) => step.run)
    .filter(Boolean)
    .join('\nsource "$GITHUB_ENV"\n');
  return Bun.spawnSync(
    [
      'bash',
      '-ec',
      `ssh() { echo "ssh called: \${!#}"; return ${sshStatus}; }\n${script}`,
    ],
    {
      env: {
        PATH: process.env.PATH,
        HOME: home,
        GITHUB_JOB: job,
        GITHUB_ENV: join(home, 'github_env'),
        REVISION: 'a'.repeat(40),
        VPS_HOST: 'example.invalid',
        VPS_PORT: '22',
        VPS_USER: 'ubuntu',
        VPS_SSH_KEY: key,
      },
    },
  );
}

beforeAll(() => {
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
});

test('[OK] a PR checks SSH independently and has no deployment step', () => {
  const check = workflow.jobs['check-ssh'];
  expect(check.needs).toBeUndefined();
  expect(check.steps.filter((step) => step.run)).toHaveLength(1);
  expect(check.steps.find((step) => step.run)?.run).not.toContain(
    'docker compose',
  );
  expect(workflow.jobs.deploy.needs).toBe('build-and-test');
});

test('[OK] a connection check only executes true on the VPS', () => {
  const result = runDeploy(
    readFileSync(keyPath, 'utf8').replaceAll('\n', '\r\n'),
  );
  expect(result.exitCode).toBe(0);
  expect(result.stdout.toString().trim()).toBe(
    'ssh called: true\nSSH authentication succeeded.',
  );
});

test('[ERROR] rejects a malformed key before connecting', () => {
  const result = runDeploy('invalid key');
  expect(result.exitCode).toBe(1);
  expect(result.stdout.toString()).toContain('::error::VPS_SSH_KEY');
  expect(result.stdout.toString()).not.toContain('ssh called');
});

test('[ERROR] a failed SSH check blocks a merged deployment', () => {
  const result = runDeploy(readFileSync(keyPath, 'utf8'), true, 255);
  expect(result.exitCode).toBe(255);
  expect(result.stdout.toString().trim()).toBe('ssh called: true');
});

test('[OK] a merge deploys the revision after checking SSH', () => {
  const result = runDeploy(readFileSync(keyPath, 'utf8'), true);
  expect(result.exitCode).toBe(0);
  expect(result.stdout.toString().trim().split('\n')).toEqual([
    'ssh called: true',
    'SSH authentication succeeded.',
    'ssh called: ' + 'a'.repeat(40),
  ]);
});

test('[ERROR] missing key stops before connecting', () => {
  const result = runDeploy('');
  expect(result.exitCode).toBe(1);
  expect(result.stderr.toString()).toContain('Missing VPS_SSH_KEY');
  expect(result.stdout.toString()).toBe('');
});
