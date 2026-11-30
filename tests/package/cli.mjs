// Runs the installed `vld` bin (scripts/check-package.mjs).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const bin = join('node_modules', '.bin', process.platform === 'win32' ? 'vld.cmd' : 'vld');
const { version } = JSON.parse(readFileSync(join('node_modules', '@oxog', 'vld', 'package.json'), 'utf8'));
const run = args => execFileSync(bin, args, { encoding: 'utf8', shell: process.platform === 'win32' });
assert.match(run(['--version']), new RegExp(`vld v${version.replace(/\./g, '\\.')}`));
assert.match(run(['--help']), /Usage:/);
console.log('CLI smoke ok');
