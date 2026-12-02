// Runs against the installed package (scripts/check-package.mjs).
const assert = require('node:assert/strict');
const { v } = require('@oxog/vld');
const { string } = require('@oxog/vld/mini');

const Tree = v.lazy(() => v.object({ v: v.number(), kids: v.array(Tree) }));
let node = { v: 'bad', kids: [] };
for (let i = 0; i < 40; i++) node = { v: i, kids: [node] };
const result = Tree.safeParse(node);
assert.equal(result.success, false);
assert.equal(result.error.issues[0].path.length, 81);
assert.throws(
  () => Tree.parse(node),
  (error) => error.name === 'ZodError'
);

assert.equal(v.coerce.number().safeParse('').data, 0);
assert.equal(v.coerce.number().safeParse('abc').success, false);
assert.equal(string().parse('mini'), 'mini');
console.log('CJS smoke ok');
