import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const projectRoot = resolve(__dirname, '..');
const testFilePattern = /(?:\.test|\.spec|_test|_spec)\.[cm]?[jt]sx?$/;

function git(args: string[]): string {
  return execFileSync('git', args, {
    cwd: projectRoot,
    encoding: 'utf8',
  });
}

function gitPaths(args: string[]): string[] {
  return git([...args, '-z'])
    .split('\0')
    .filter(Boolean);
}

function baseRef(): string {
  if (process.env.TEST_BASE_REF) return process.env.TEST_BASE_REF;

  for (const ref of ['origin/main', 'main']) {
    try {
      git(['rev-parse', '--verify', '--quiet', ref]);
      return ref;
    } catch {
      // Try the next available base ref.
    }
  }

  throw new Error(
    'No se encontró main. Define TEST_BASE_REF con la rama base.',
  );
}

export function changedPaths(base: string): string[] {
  const mergeBase = git(['merge-base', 'HEAD', base]).trim();
  return [
    ...new Set([
      ...gitPaths([
        'diff',
        '--name-only',
        '--diff-filter=ACMRD',
        mergeBase,
        'HEAD',
      ]),
      ...gitPaths(['diff', '--name-only', '--diff-filter=ACMRD', 'HEAD']),
      ...gitPaths(['ls-files', '--others', '--exclude-standard']),
    ]),
  ].sort();
}

export function selectTests(
  changed: string[],
  fileExists: (path: string) => boolean,
): { tests: string[]; missing: string[] } {
  const tests = new Set<string>();
  const missing: string[] = [];
  const paths = new Set(changed);

  for (const path of changed) {
    if (
      path.startsWith('test/') &&
      testFilePattern.test(path) &&
      !fileExists(path)
    ) {
      paths.add(
        `src/${path.slice('test/'.length).replace(testFilePattern, '.ts')}`,
      );
    }
  }

  for (const path of paths) {
    if (path.startsWith('test/') && testFilePattern.test(path)) {
      if (fileExists(path)) tests.add(path);
      continue;
    }

    if (
      !path.startsWith('src/') ||
      !path.endsWith('.ts') ||
      testFilePattern.test(path) ||
      !fileExists(path)
    )
      continue;

    const stem = path.slice('src/'.length, -'.ts'.length);
    const candidates = [`test/${stem}.test.ts`, `test/${stem}.spec.ts`];
    const matches = candidates.filter(fileExists);
    if (matches.length === 0)
      missing.push(`${path} → ${candidates.join(' o ')}`);
    for (const match of matches) tests.add(match);
  }

  return { tests: [...tests].sort(), missing: missing.sort() };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(__dirname, 'test-branch.ts')
) {
  try {
    const base = baseRef();
    const changed = changedPaths(base);
    const { tests, missing } = selectTests(changed, (path) =>
      existsSync(resolve(projectRoot, path)),
    );

    console.log(`Base: ${base}. Archivos cambiados: ${changed.length}.`);
    if (missing.length > 0) {
      console.error('Faltan archivos de prueba:');
      for (const item of missing) console.error(`  ${item}`);
    }

    if (tests.length > 0) {
      console.log(`Ejecutando ${tests.length} archivo(s) de prueba.`);
      const result = spawnSync(
        'bun',
        ['test', ...tests.map((path) => `./${path}`)],
        {
          cwd: projectRoot,
          stdio: 'inherit',
        },
      );
      if (result.error) throw result.error;
      if (result.status !== 0) process.exitCode = result.status ?? 1;
    } else {
      console.log('No hay pruebas para ejecutar.');
    }

    if (missing.length > 0) process.exitCode = 1;
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
