// Managed by oxog-standard: edit it there and run `oxog-sync`.
//
// Verifies the packed npm archive the way consumers use it:
//  1. publint and attw (Are The Types Wrong) lint the archive's package.json,
//     exports map and declarations (Node 20+; both tools need it);
//  2. the archive is installed into a scratch project with no runtime
//     dependencies (unless package.json explains one in
//     "oxog.runtimeDependenciesReason"), every entry point is imported with ESM
//     and, if it has a CommonJS build, with require(); both resolutions and the
//     consumer type fixtures tests/package/*.{mts,cts} are type-checked with
//     `module: NodeNext` and `verbatimModuleSyntax`;
//  3. package-specific smoke tests tests/package/*.{mjs,cjs} run against it, with
//     OXOG_PACKAGE_ROOT set to the repo root (for dev dependencies they borrow).
//
// Per-package options in package.json under "oxog.packageCheck":
//   { "esmOnly": true }              the package ships no CommonJS build at all
//   { "attwIgnore": ["false-cjs"] }  attw rules to ignore (explain why in a comment)
//   { "patternSamples": { "./languages/*": ["javascript", "python"] } }
//                                    values to check a subpath pattern with (required per pattern)
//   { "typeOnly": ["./types"] }      entries with no runtime exports (declarations or side effects only)
//   { "install": ["react-dom@^19"] }  extra packages the smoke tests need in the scratch project
// An entry whose exports target has no CommonJS file (no "require" condition and
// no .cjs default) is treated as ESM-only automatically.
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const options = manifest.oxog?.packageCheck ?? {};
const project = mkdtempSync(join(tmpdir(), 'oxog-package-'));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const nodeMajor = Number(process.versions.node.split('.')[0]);
// Drop npm settings inherited from the outer command: `allow-scripts` is rejected by
// project installs, and `dry-run` (from `npm publish --dry-run`) would skip packing.
const inherited = new Set(['npm_config_allow_scripts', 'npm_config_dry_run']);
const env = Object.fromEntries(
  Object.entries({
    ...process.env,
    HUSKY: '0',
    OXOG_PACKAGE_ROOT: root,
    PACKAGE_ROOT: root,
  }).filter(([name]) => !inherited.has(name.toLowerCase()))
);
// npm.cmd (and other .cmd shims) can only be started through a shell on Windows
const run = (command, args, cwd) =>
  execFileSync(command, args, {
    cwd,
    stdio: 'inherit',
    env,
    shell: process.platform === 'win32' && command.endsWith('.cmd'),
  });
const bin = (name) =>
  join(root, 'node_modules', '.bin', process.platform === 'win32' ? `${name}.cmd` : name);

/** Whether an exports target offers a CommonJS file. */
function hasCjs(target) {
  if (typeof target === 'string')
    return target.endsWith('.cjs') || (manifest.type !== 'module' && target.endsWith('.js'));
  if (!target || typeof target !== 'object') return false;
  if ('require' in target) return true;
  return Object.entries(target).some(
    ([condition, value]) => condition !== 'import' && condition !== 'types' && hasCjs(value)
  );
}
const exportsMap = manifest.exports ?? { '.': manifest.main ?? './index.js' };
const typeOnly = new Set(options.typeOnly ?? []);
const entries = Object.entries(exportsMap)
  // "./package.json" is metadata; a null target blocks a subpath on purpose
  .filter(([key, target]) => key !== './package.json' && target !== null)
  .flatMap(([key, target]) => {
    if (!key.includes('*')) return [[key, target]];
    const samples = options.patternSamples?.[key];
    if (!samples?.length)
      throw new Error(
        `Add oxog.packageCheck.patternSamples["${key}"] (values to check the pattern with)`
      );
    return samples.map((sample) => [key.replace('*', sample), target]);
  })
  .map(([key, target]) => ({
    subpath: key,
    specifier: key === '.' ? manifest.name : `${manifest.name}/${key.slice(2)}`,
    cjs: !options.esmOnly && hasCjs(target),
    typeOnly: typeOnly.has(key),
  }));
const cjsEntries = entries.filter((e) => e.cjs);
const esmOnlyEntries = entries.filter((e) => !e.cjs);

try {
  const dependencies = Object.keys(manifest.dependencies ?? {});
  if (dependencies.length && !manifest.oxog?.runtimeDependenciesReason) {
    throw new Error(
      `Runtime dependencies (${dependencies.join(', ')}) must be bundled; see oxog-standard README`
    );
  }

  run(npm, ['pack', '--ignore-scripts', '--pack-destination', project], root);
  const archive = readdirSync(project).find((name) => name.endsWith('.tgz'));
  if (!archive) throw new Error('npm pack produced no archive');
  const archivePath = join(project, archive);

  // 1. Package metadata and declarations
  if (nodeMajor >= 20) {
    run(bin('publint'), ['run', archivePath, '--strict'], root);
    const ignore = options.attwIgnore?.length ? ['--ignore-rules', ...options.attwIgnore] : [];
    if (cjsEntries.length) {
      const exclude = esmOnlyEntries.length
        ? ['--exclude-entrypoints', ...esmOnlyEntries.map((e) => e.subpath)]
        : [];
      run(bin('attw'), [archivePath, '--format', 'table-flipped', ...exclude, ...ignore], root);
    }
    if (esmOnlyEntries.length) {
      const only = cjsEntries.length
        ? ['--entrypoints', ...esmOnlyEntries.map((e) => e.subpath)]
        : [];
      run(
        bin('attw'),
        [archivePath, '--format', 'table-flipped', '--profile', 'esm-only', ...only, ...ignore],
        root
      );
    }
  } else {
    console.log(`Skipping publint and attw on Node ${process.versions.node} (they need Node 20+)`);
  }

  // 2. Install and load every entry point
  writeFileSync(join(project, 'package.json'), '{"private":true}');
  // Optional peers (e.g. framework adapters) are installed so every entry point can load.
  const peers = Object.keys(manifest.peerDependencies ?? {}).map(
    (name) => `${name}@${manifest.peerDependencies[name]}`
  );
  const extra = options.install ?? [];
  run(
    npm,
    [
      'install',
      '--prefer-offline',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      '--no-package-lock',
      archivePath,
      ...peers,
      ...extra,
    ],
    project
  );

  writeFileSync(
    join(project, 'check.mjs'),
    `${entries.map((e, i) => `import * as m${i} from '${e.specifier}';`).join('\n')}\n` +
      `${entries.map((e, i) => (e.typeOnly ? '' : `if (Object.keys(m${i}).length === 0) throw new Error('${e.specifier}: no ESM exports');`)).join('\n')}\n` +
      `console.log('ESM ok (${entries.length} entries)');\n`
  );
  run(process.execPath, ['check.mjs'], project);

  const typeFiles = ['types.mts'];
  writeFileSync(
    join(project, 'types.mts'),
    `${entries.map((e, i) => `import * as t${i} from '${e.specifier}';`).join('\n')}\nexport { ${entries.map((_, i) => `t${i}`).join(', ')} };\n`
  );
  if (cjsEntries.length) {
    writeFileSync(
      join(project, 'check.cjs'),
      `${cjsEntries.map((e) => (e.typeOnly ? `require('${e.specifier}');` : `if (Object.keys(require('${e.specifier}')).length === 0) throw new Error('${e.specifier}: no CJS exports');`)).join('\n')}\nconsole.log('CJS ok (${cjsEntries.length} entries)');\n`
    );
    run(process.execPath, ['check.cjs'], project);
    // (no ES export syntax in a .cts under verbatimModuleSyntax; referencing the imports is enough)
    writeFileSync(
      join(project, 'types.cts'),
      `${cjsEntries.map((e, i) => `import t${i} = require('${e.specifier}');`).join('\n')}\nvoid [${cjsEntries.map((_, i) => `t${i}`).join(', ')}];\n`
    );
    typeFiles.push('types.cts');
  }
  const fixtureDir = join(root, 'tests/package');
  const fixtures = existsSync(fixtureDir)
    ? readdirSync(fixtureDir).filter((name) => /\.(mts|cts)$/.test(name))
    : [];
  for (const name of fixtures) copyFileSync(join(fixtureDir, name), join(project, name));
  run(
    process.execPath,
    [
      join(root, 'node_modules/typescript/bin/tsc'),
      '--noEmit',
      '--strict',
      '--module',
      'NodeNext',
      '--moduleResolution',
      'NodeNext',
      '--verbatimModuleSyntax',
      '--skipLibCheck',
      'false',
      '--types',
      'node',
      '--typeRoots',
      join(root, 'node_modules/@types'),
      ...typeFiles,
      ...fixtures,
    ],
    project
  );

  // 3. Package-specific smoke tests
  const smokeTests = existsSync(fixtureDir)
    ? readdirSync(fixtureDir).filter((name) => /\.(mjs|cjs)$/.test(name))
    : [];
  for (const name of smokeTests) {
    copyFileSync(join(fixtureDir, name), join(project, name));
    run(process.execPath, [name], project);
  }
  console.log(
    `Package ${manifest.name}@${manifest.version} verified (${entries.length} entry points, ` +
      `${fixtures.length} type fixtures, ${smokeTests.length} smoke tests)`
  );
} finally {
  rmSync(project, { recursive: true, force: true });
}
