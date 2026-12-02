import { spawnSync } from 'node:child_process';
if (process.env.HUSKY === '0') { console.log('Hook installation skipped (HUSKY=0).'); process.exit(0); }
const git = (...args) => spawnSync('git', args, { encoding: 'utf8' });
const root = git('rev-parse', '--show-toplevel');
if (root.status !== 0) { console.log('Not a Git checkout; hooks were not installed.'); process.exit(0); }
const current = git('config', '--get', 'core.hooksPath');
if (current.status === 0 && current.stdout.trim() !== '.githooks') {
  console.error('Existing hooksPath preserved. Configure the new hook manually if desired.'); process.exit(1);
}
const result = spawnSync('git', ['config', '--local', 'core.hooksPath', '.githooks'], { stdio: 'inherit' });
process.exitCode = result.status ?? 1;
