import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const workflow = Bun.YAML.parse(
  readFileSync('.github/workflows/ci.yml', 'utf8'),
) as {
  jobs: { deploy: { steps: { env?: Record<string, string> }[] } };
};

test('[OK] deployment reads VPS settings from GitHub secrets', () => {
  const env = workflow.jobs.deploy.steps.find((step) => step.env?.VPS_HOST)?.env;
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
