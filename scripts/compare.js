/**
 * Compares pictures of the current files with an earlier version:
 *   npm run compare              with the last commit
 *   npm run compare -- v22.0.0   with a tag, branch or commit
 * Differences open in the browser with a before/after slider.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const reference = process.argv[2] || 'HEAD';
const folder = join(mkdtempSync(join(tmpdir(), 'home3dashboard-')), 'before');

function run(command, args, options = {}) {
  const { status } = spawnSync(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    ...options,
  });
  return status === 0;
}
const takePictures = (preview, ...args) =>
  run('npx', ['playwright', 'test', '--project=visual', ...args], {
    env: { ...process.env, PREVIEW: preview },
  });

function stop(message) {
  console.error(message);
  process.exitCode = 1;
}

try {
  if (!run('git', ['worktree', 'add', '--detach', folder, reference])) stop(`Unknown version: ${reference}`);
  else if (!existsSync(join(folder, 'scripts/build.js'))) stop(`${reference} is older than this comparison.`);
  else {
    symlinkSync(join(process.cwd(), 'node_modules'), join(folder, 'node_modules'), 'junction');
    if (!run('node', ['scripts/build.js'], { cwd: folder }) || !run('node', ['scripts/build.js']))
      stop('Build failed.');
    else {
      rmSync('test-results-baseline', { recursive: true, force: true });
      console.log(`\nPictures of ${reference}`);
      takePictures(join(folder, 'dist/preview.html'), '--update-snapshots', '--reporter=line');
      console.log('\nPictures of the current files');
      if (takePictures(join(process.cwd(), 'dist/preview.html'))) console.log('\nNo visible difference.');
      else {
        stop('\nThere are differences.');
        if (!process.env.CI) run('npx', ['playwright', 'show-report']);
      }
    }
  }
} finally {
  run('git', ['worktree', 'remove', '--force', folder]);
}
