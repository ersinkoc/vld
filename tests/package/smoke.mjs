// Runs against the installed package (scripts/check-package.mjs).
import assert from 'node:assert/strict';
import { v, VldError } from '@oxog/vld';
import { z } from '@oxog/vld/v4';

const User = v.object({
  name: v.string().min(2),
  email: v.string().email(),
  age: v.number().int().positive().optional(),
  role: v.enum(['admin', 'user']).default('user'),
});
assert.deepEqual(User.parse({ name: 'Ada', email: 'ada@example.com' }), {
  name: 'Ada',
  email: 'ada@example.com',
  role: 'user',
});

const bad = User.safeParse({ name: 'A', email: 'nope', age: -1, extra: 1 });
assert.equal(bad.success, false);
assert.deepEqual(
  bad.error.issues.map((issue) => issue.path.join('.')),
  ['name', 'email', 'age']
);
assert.ok(bad.error instanceof VldError);

// Unknown keys are stripped and never pollute the prototype.
const parsed = v
  .object({ a: v.string() })
  .passthrough()
  .parse(JSON.parse('{"a":"x","__proto__":{"polluted":true}}'));
assert.equal(Object.getPrototypeOf(parsed), Object.prototype);
assert.equal({}.polluted, undefined);

// A deeply nested invalid value is rejected promptly (linear time).
const Json = v.lazy(() =>
  v.union([
    v.string(),
    v.number(),
    v.boolean(),
    v.null(),
    v.array(Json),
    v.record(v.string(), Json),
  ])
);
let deep = undefined;
for (let i = 0; i < 60; i++) deep = i % 2 ? [deep] : { k: deep };
const started = Date.now();
assert.equal(Json.safeParse(deep).success, false);
assert.ok(Date.now() - started < 2000, 'deep rejection took too long');

assert.equal(z.string().parse('drop-in'), 'drop-in');
console.log('ESM smoke ok');
