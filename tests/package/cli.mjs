// Runs the installed `vld` bin (scripts/check-package.mjs).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const bin = resolve('node_modules', '.bin', process.platform === 'win32' ? 'vld.cmd' : 'vld');
const { version } = JSON.parse(
  readFileSync(join('node_modules', '@oxog', 'vld', 'package.json'), 'utf8')
);
const run = (args, cwd) =>
  execFileSync(bin, args, { cwd, encoding: 'utf8', shell: process.platform === 'win32' });
assert.match(run(['--version']), new RegExp(`vld v${version.replace(/\./g, '\\.')}`));
assert.match(run(['--help']), /Usage:/);

// F217: `vld validate` loads schemas from directories whose names need URL encoding
// (also covered by tests/cli; the `#` case only here, see the note there).
const root = mkdtempSync(join(tmpdir(), 'vld-cli-dirs-'));
try {
  for (const name of [
    'with space',
    'hash#dir',
    'percent%20dir',
    '\u00fc\u00efc\u00f6d\u00e9',
    'a+b&c=d',
  ]) {
    const dir = join(root, name);
    mkdirSync(dir);
    writeFileSync(
      join(dir, 'schema.cjs'),
      'module.exports = { parse(v) { return v; }, safeParse(v) { return { success: true, data: { via: "s", value: v } }; } };\n'
    );
    writeFileSync(join(dir, 'data.json'), '[1]');
    assert.deepEqual(
      JSON.parse(run(['validate', 'schema.cjs', 'data.json', '--json'], dir)),
      { success: true, data: { via: 's', value: [1] } },
      name
    );
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log('CLI smoke ok');
