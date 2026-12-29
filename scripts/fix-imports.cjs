const fs = require('fs');
const path = require('path');
const ts = require('typescript');

// TypeScript emits private implementation notes in both declaration trees.
// Remove only those comments, preserving public docs and declaration text.
function omitPrivateDocs(file, source) {
  if (!source.includes('private ')) return source;
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
  const ranges = [];
  function visit(node) {
    if (ts.isClassDeclaration(node)) {
      for (const member of node.members) {
        if (member.modifiers?.some((m) => m.kind === ts.SyntaxKind.PrivateKeyword)) {
          ranges.push(...(member.jsDoc ?? []));
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  for (const { pos, end } of ranges.reverse()) {
    source = source.slice(0, pos) + source.slice(end);
  }
  return source;
}

function isDirectory(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function fixImportPath(importPath, currentDir) {
  if (path.extname(importPath)) {
    return importPath;
  }
  const fullPath = path.resolve(currentDir, importPath);
  if (isDirectory(fullPath)) {
    return importPath + '/index.js';
  }
  return importPath + '.js';
}

function fixImports(dir) {
  const files = fs.readdirSync(dir, { withFileTypes: true });
  for (const file of files) {
    const fullPath = path.join(dir, file.name);
    if (file.isDirectory()) {
      fixImports(fullPath);
    } else if (file.name.endsWith('.js') || file.name.endsWith('.d.ts')) {
      let content = fs.readFileSync(fullPath, 'utf-8');
      const currentDir = path.dirname(fullPath);

      content = content.replace(/from\s+(['"])(\.[^'"]+)\1/g, (match, quote, importPath) => {
        return `from ${quote}${fixImportPath(importPath, currentDir)}${quote}`;
      });

      content = content.replace(
        /import\(\s*(['"])(\.[^'"]+)\1\s*\)/g,
        (match, quote, importPath) => {
          return `import(${quote}${fixImportPath(importPath, currentDir)}${quote})`;
        }
      );

      if (file.name.endsWith('.d.ts')) content = omitPrivateDocs(fullPath, content);
      fs.writeFileSync(fullPath, content);
    }
  }
}

fixImports('./dist');
for (const binPath of ['./dist/cli/bin.js']) {
  if (fs.existsSync(binPath)) {
    fs.chmodSync(binPath, 0o755);
  }
}
console.log('Fixed all imports');
