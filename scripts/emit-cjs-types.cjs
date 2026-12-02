// Emits CommonJS declaration files next to the CJS bundle.
//
// The package is "type": "module", so dist/**/*.d.ts are ES module
// declarations. A CommonJS consumer resolving the `require` condition needs
// declarations TypeScript treats as CommonJS - otherwise
// `import vld = require('@oxog/vld')` under `module: node16` fails with
// TS1471 ("only resolves to an ES module") and newer compilers type the
// require as an ES module import ("masquerading as ESM").
//
// Each dist/<path>.d.ts is copied to dist/cjs/<path>.d.cts with its relative
// `./x.js` specifiers rewritten to `./x.cjs`, so the CJS declaration graph
// stays CommonJS end to end. package.json points every `require.types`
// condition at these files.
const fs = require('fs');
const path = require('path');

const distDir = path.resolve(__dirname, '..', 'dist');
const cjsDir = path.join(distDir, 'cjs');

function listDeclarations(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (full === cjsDir) continue;
      out.push(...listDeclarations(full));
    } else if (entry.name.endsWith('.d.ts')) {
      out.push(full);
    }
  }
  return out;
}

const relativeSpecifier = /((?:from|import)\s*\(?\s*)(['"])(\.{1,2}\/[^'"]*?)\.js\2/g;

if (!fs.existsSync(cjsDir)) {
  console.error('emit-cjs-types: dist/cjs is missing; run the bundle step first.');
  process.exit(1);
}

let count = 0;
for (const file of listDeclarations(distDir)) {
  const rel = path.relative(distDir, file);
  const target = path.join(cjsDir, rel.replace(/\.d\.ts$/, '.d.cts'));
  const source = fs.readFileSync(file, 'utf8');
  const converted = source.replace(
    relativeSpecifier,
    (_m, lead, quote, spec) => `${lead}${quote}${spec}.cjs${quote}`
  );
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, converted);
  count++;
}
console.log(`emit-cjs-types: wrote ${count} .d.cts declarations to dist/cjs`);
