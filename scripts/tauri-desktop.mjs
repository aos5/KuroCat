import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const cwd = process.platform === 'win32' ? new URL('private-windows/', root) : root;
const cli = createRequire(import.meta.url).resolve('@tauri-apps/cli/tauri.js');
const child = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  cwd: fileURLToPath(cwd), stdio: 'inherit',
});
if (child.error) throw child.error;
process.exitCode = child.status ?? 1;
