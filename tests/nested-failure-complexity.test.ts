/**
 * Regression tests for 3.3.4: rejecting a deeply nested invalid value must
 * cost time linear in its depth.
 *
 * Before the fix, collection validators (array, tuple, record, map, set)
 * re-validated the element that failed through safeParse() after parse() had
 * already thrown for it, so every nesting level doubled the work: an invalid
 * leaf ~25 levels deep (a few hundred bytes of JSON) took seconds to reject,
 * 1000 levels never finished. Each case counts the leaf refinement's calls,
 * which is deterministic: linear means one call per level and run.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { v, setLocale } from '../src';
import { VldError } from '../src/errors-core';
import { failureOf, type VldBase } from '../src/validators/base';

type Wrap = {
  schema: (inner: VldBase<any, any>) => VldBase<any, any>;
  value: (inner: unknown) => unknown;
};

const DEPTH = 18;

/** Nest `wrap` DEPTH times around a counted leaf that rejects the deepest value. */
function nest(wrap: Wrap, depth = DEPTH) {
  let calls = 0;
  const leaf = v.number().refine((n) => {
    calls += 1;
    return n > 0;
  }, 'must be positive');
  let schema: VldBase<any, any> = leaf;
  let value: unknown = -1;
  for (let i = 0; i < depth; i++) {
    schema = wrap.schema(schema);
    value = wrap.value(value);
  }
  return {
    schema,
    value,
    run(mode: 'parse' | 'safeParse'): { calls: number; issues: VldError['issues'] } {
      calls = 0;
      let issues: VldError['issues'] = [];
      if (mode === 'safeParse') {
        const result = schema.safeParse(value);
        expect(result.success).toBe(false);
        issues = result.error!.issues;
      } else {
        try {
          schema.parse(value);
        } catch (error) {
          issues = (error as VldError).issues;
        }
      }
      return { calls, issues };
    },
  };
}

const wraps: Record<string, Wrap> = {
  array: { schema: (s) => v.array(s), value: (x) => [x] },
  'array().min()': { schema: (s) => v.array(s).min(1), value: (x) => [x] },
  tuple: { schema: (s) => v.tuple([s]), value: (x) => [x] },
  'tuple().rest()': { schema: (s) => v.tuple([v.string()]).rest(s), value: (x) => ['a', x] },
  record: { schema: (s) => v.record(v.string(), s), value: (x) => ({ k: x }) },
  'record(enum)': { schema: (s) => v.record(v.enum(['k']), s), value: (x) => ({ k: x }) },
  map: { schema: (s) => v.map(v.string(), s), value: (x) => new Map([['k', x]]) },
  'map (failing key)': { schema: (s) => v.map(s, v.string()), value: (x) => new Map([[x, 'v']]) },
  set: { schema: (s) => v.set(s), value: (x) => new Set([x]) },
  'lazy(array)': { schema: (s) => v.lazy(() => v.array(s)), value: (x) => [x] },
  'array(nullable(array))': { schema: (s) => v.array(v.array(s).nullable()), value: (x) => [[x]] },
  'array(nullish(array))': { schema: (s) => v.array(v.array(s).nullish()), value: (x) => [[x]] },
  'array(optional)': { schema: (s) => v.array(s.optional()), value: (x) => [x] },
  'array(default)': { schema: (s) => v.array(v.array(s).default([])), value: (x) => [[x]] },
  'array(readonly)': { schema: (s) => v.array(s).readonly(), value: (x) => [x] },
  'array(brand)': { schema: (s) => v.array(s).brand(), value: (x) => [x] },
  'array(describe)': { schema: (s) => v.array(s).describe('level'), value: (x) => [x] },
  'array(refine)': { schema: (s) => v.array(s).refine(() => true), value: (x) => [x] },
  'array(superRefine)': {
    schema: (s) => v.array(s).superRefine(() => undefined),
    value: (x) => [x],
  },
  'array(transform)': { schema: (s) => v.array(s).transform((a) => a), value: (x) => [x] },
  'array(pipe)': { schema: (s) => v.array(s).pipe(v.any()), value: (x) => [x] },
  'preprocess(array)': { schema: (s) => v.preprocess((a) => a, v.array(s)), value: (x) => [x] },
  'array(object)': {
    schema: (s) => v.array(v.object({ k: s, n: v.number() })),
    value: (x) => [{ k: x, n: 1 }],
  },
  'array(strict object)': {
    schema: (s) => v.array(v.object({ k: s }).strict()),
    value: (x) => [{ k: x }],
  },
  'array(passthrough object)': {
    schema: (s) => v.array(v.object({ k: s }).passthrough()),
    value: (x) => [{ k: x, z: 1 }],
  },
  'array(catchall object)': {
    schema: (s) => v.array(v.object({ k: s }).catchall(v.any())),
    value: (x) => [{ k: x }],
  },
  'array(getter object)': {
    schema: (s) =>
      v.array(
        v.object({
          get k() {
            return s;
          },
        })
      ),
    value: (x) => [{ k: x }],
  },
  'array(discriminatedUnion)': {
    schema: (s) =>
      v.array(
        v.discriminatedUnion('t', [
          v.object({ t: v.literal('a'), k: s }),
          v.object({ t: v.literal('b') }),
        ])
      ),
    value: (x) => [{ t: 'a', k: x }],
  },
  'array(union)': { schema: (s) => v.array(v.union([v.string(), s])), value: (x) => [x] },
  'array(intersection)': {
    schema: (s) => v.array(v.intersection(v.object({ k: s }), v.object({}))),
    value: (x) => [{ k: x }],
  },
};

describe('nested invalid values are rejected in linear time', () => {
  for (const [name, wrap] of Object.entries(wraps)) {
    it(`${name}: the failing leaf runs a bounded number of times`, () => {
      const nested = nest(wrap);
      for (const mode of ['parse', 'safeParse'] as const) {
        const { calls, issues } = nest(wrap).run(mode);
        // Exponential growth meant 2^18 = 262144+ calls here.
        expect(calls).toBeLessThanOrEqual(8);
        expect(issues.length).toBeGreaterThanOrEqual(1);
        // Zod reports set members and non-key-shaped map keys without a path segment.
        if (!/^(set|map \(failing key\))$/.test(name)) {
          expect(issues[0]!.path.length).toBeGreaterThanOrEqual(DEPTH);
        }
      }
      // parse() and safeParse() still agree on the reported issues.
      expect(nested.run('parse').issues).toEqual(nested.run('safeParse').issues);
    });
  }

  it('rejects a recursive tree with an invalid node 1000 levels deep promptly', () => {
    type Node = { v: number; kids: Node[] };
    const Tree: VldBase<any, Node> = v.lazy(() => v.object({ v: v.number(), kids: v.array(Tree) }));
    let node: Node = { v: 'bad' as unknown as number, kids: [] };
    for (let i = 0; i < 1000; i++) node = { v: i, kids: [node] };
    const started = Date.now();
    const result = Tree.safeParse(node);
    expect(Date.now() - started).toBeLessThan(5000);
    // Under a small stack the overflow itself is reported as the issue; either
    // way the value is rejected, quickly.
    expect(result.success).toBe(false);
  });

  it('rejects a deep JSON-like value promptly (lazy union of array/record)', () => {
    const Json: VldBase<any, any> = v.lazy(() =>
      v.union([
        v.string(),
        v.number(),
        v.boolean(),
        v.null(),
        v.array(Json),
        v.record(v.string(), Json),
      ])
    );
    let value: unknown = undefined;
    for (let i = 0; i < 200; i++) value = i % 2 ? [value] : { k: value };
    const started = Date.now();
    expect(Json.safeParse(value).success).toBe(false);
    expect(() => Json.parse(value)).toThrow(VldError);
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it('reports every failing node of a tree, each once', () => {
    let calls = 0;
    const leaf = v.number().refine((n) => {
      calls += 1;
      return n > 0;
    });
    type Node = { v: number; kids: Node[] };
    const Tree: VldBase<any, Node> = v.lazy(() => v.object({ v: leaf, kids: v.array(Tree) }));
    let node: Node = { v: -1, kids: [] };
    for (let i = 0; i < 30; i++)
      node = { v: -1, kids: [{ v: 1, kids: [] }, node, { v: 2, kids: [] }] };
    const result = Tree.safeParse(node);
    expect(result.success).toBe(false);
    expect(result.error!.issues).toHaveLength(31);
    // 31 failing + 60 valid leaves; valid siblings are re-checked at most once.
    expect(calls).toBeLessThan(31 * 2 + 60 * 3);
  });
});

describe('failure reuse keeps safeParse semantics', () => {
  it('a self-referencing lazy schema still surfaces the stack overflow', () => {
    const Self: VldBase<any, unknown> = v.lazy(() => Self);
    expect(() => v.array(Self).parse([1])).toThrow(RangeError);
  });

  it('re-validates when the element threw something other than a VldError', () => {
    const boom = v.custom(() => {
      throw new Error('boom');
    });
    const result = v.array(v.array(boom)).safeParse([[1]]);
    expect(result.success).toBe(false);
  });

  it('a pipe whose second stage fails is reported from the second stage', () => {
    const schema = v.array(v.string().pipe(v.string().min(3)));
    const result = schema.safeParse(['ab', 'abcd', 1]);
    expect(result.success).toBe(false);
    expect(result.error!.issues.map((issue) => issue.path)).toEqual([[0], [2]]);
  });

  it('a pipe whose first stage fails inside a collection reports that stage', () => {
    const schema = v.array(v.array(v.number()).pipe(v.array(v.any()).min(1)));
    const result = schema.safeParse([[1], ['x']]);
    expect(result.success).toBe(false);
    expect(result.error!.issues.map((issue) => issue.path)).toEqual([[1, 0]]);
  });

  it('a continuable superRefine inside a collection keeps its extra issue', () => {
    const schema = v.array(
      v
        .string()
        .min(3)
        .superRefine((s, ctx) => {
          if (!s.startsWith('x')) ctx.addIssue({ code: 'custom', message: 'needs x' });
        })
    );
    const result = schema.safeParse(['ab']);
    expect(result.success).toBe(false);
    expect(result.error!.issues.map((issue) => issue.message)).toEqual([
      expect.any(String),
      'needs x',
    ]);
  });

  it('collections whose element failed with a non-VldError map it as safeParse does', () => {
    const throwing = v.number().transform((): number => {
      throw new Error('no');
    });
    for (const schema of [
      v.array(v.array(throwing)),
      v.array(v.tuple([throwing])),
      v.array(v.intersection(throwing, v.any())),
    ]) {
      const result = schema.safeParse([[1]]);
      expect(result.success).toBe(false);
    }
  });

  it('a map reports the failing entry once, with the other entries checked', () => {
    const schema = v.map(v.string(), v.array(v.number()));
    const result = schema.safeParse(
      new Map<unknown, unknown>([
        ['a', [1]],
        ['b', ['x']],
        ['c', 'no'],
      ])
    );
    expect(result.success).toBe(false);
    expect(result.error!.issues).toHaveLength(2);
  });

  it('a set and a map keyed by NaN match the failing entry', () => {
    const nanSet = v.set(v.number().refine(() => false, 'never'));
    expect(nanSet.safeParse(new Set([NaN])).success).toBe(false);
    const nanMap = v.map(
      v.nan().refine(() => false, 'never'),
      v.string()
    );
    expect(nanMap.safeParse(new Map([[NaN, 'x']])).success).toBe(false);
  });

  it('a strict object stopped by unknown keys inside an array keeps its issue', () => {
    const schema = v.array(v.object({ a: v.array(v.number()) }).strict());
    const result = schema.safeParse([{ a: [1], extra: true }]);
    expect(result.success).toBe(false);
    expect(result.error!.issues[0]!.code).toBe('unrecognized_keys');
  });
});

describe('VldError.message is computed lazily (Zod 4 parity)', () => {
  afterEach(() => setLocale('en'));

  it('still reads as the pretty-printed issue list', () => {
    const error = v.object({ a: v.string() }).safeParse({ a: 1 }).error!;
    expect(error.message).toBe(JSON.stringify(error.issues, null, 2));
    expect(String(error)).toContain('ZodError: [');
    expect(error.stack).toContain('ZodError: [');
    expect(Object.keys(error)).not.toContain('message');
  });

  it('keeps plain assignment semantics', () => {
    const error = new VldError([{ code: 'custom', path: [], message: 'x' }]);
    (error as { message: string }).message = 'replaced';
    expect(error.message).toBe('replaced');
    expect(Object.getOwnPropertyDescriptor(error, 'message')).toMatchObject({
      value: 'replaced',
      writable: true,
      enumerable: false,
    });
  });

  it('keeps an explicit custom message as given', () => {
    expect(new VldError([], 'custom text').message).toBe('custom text');
  });

  it('union messages of locales that list the option errors are unchanged', () => {
    setLocale('de');
    const error = v.union([v.string(), v.number()]).safeParse(true).error!;
    expect(error.issues[0]!.message).toContain(':');
    setLocale('en');
    expect(v.union([v.string(), v.number()]).safeParse(true).error!.issues[0]!.message).toBe(
      'Invalid input'
    );
  });
});

describe('failureOf edge cases (same result as safeParse)', () => {
  afterEach(() => setLocale('en'));

  /** A custom check that fails on its first call and passes afterwards. */
  const flaky = () => {
    let calls = 0;
    return v.custom<unknown>(() => ++calls > 1, 'first call fails');
  };

  it('looks through wrappers only when they hand the value on unchanged', () => {
    const thrown = new VldError([{ code: 'custom', path: [], message: 'x' }]);
    const inner = v.array(v.number());
    for (const schema of [
      inner.optional(),
      inner.nullable(),
      inner.nullish(),
      inner.default([]),
    ] as VldBase<any, any>[]) {
      // Values the wrapper answers itself are re-validated by the wrapper.
      expect(failureOf(schema, null, thrown).success).toBe(schema.safeParse(null).success);
      expect(failureOf(schema, undefined, thrown).success).toBe(
        schema.safeParse(undefined).success
      );
      // Other values reach the array, whose parse failure is its safeParse result.
      expect(failureOf(schema, ['x'], thrown)).toEqual({ success: false, error: thrown });
    }
  });

  it('stops looking through after 64 pass-through wrappers', () => {
    let schema: VldBase<any, any> = v.array(v.number());
    for (let i = 0; i < 70; i++) schema = schema.optional();
    const result = failureOf(schema, ['x'], new Error('not a VldError'));
    expect(result.success).toBe(false);
    expect(result.error!.issues[0]!.path).toEqual([0]);
  });

  it('a lazy getter that returns no schema is reported as before', () => {
    const broken = v.lazy(() => undefined as unknown as VldBase<any, any>);
    const message = "Cannot read properties of undefined (reading 'safeParse')";
    expect(v.array(broken).safeParse([1]).error!.issues).toEqual([
      { code: 'invalid_array', path: [], message },
    ]);
    expect(v.array(v.array(broken)).safeParse([[1]]).error!.issues).toEqual([
      { code: 'invalid_array', path: [0], message },
    ]);
    expect(v.array(v.tuple([broken])).safeParse([[1]]).error!.issues).toEqual([
      { code: 'invalid_array', path: [0], message },
    ]);
  });

  it('maps non-VldError failures of array, tuple and intersection children', () => {
    const boom = v.any().transform((): unknown => {
      throw new Error('boom');
    });
    expect(v.array(v.array(boom)).safeParse([[1]]).error!.issues[0]!.path).toEqual([0, 0]);
    expect(v.array(v.intersection(boom, v.any())).safeParse([1]).error!.issues[0]!.path).toEqual([
      0,
    ]);
    // Unmergeable intersection results throw a plain Error inside parse().
    const conflicting = v.array(
      v.intersection(
        v.string().transform((s) => `${s}!`),
        v.string()
      )
    );
    expect(conflicting.safeParse(['a']).error!.issues[0]!.path).toEqual([0]);
    const nullLazy = v.array(v.lazy(() => null as unknown as VldBase<any, any>));
    expect(nullLazy.safeParse([1]).success).toBe(false);
    const pipeOfBoom = v.array(boom.pipe(v.any()));
    expect(pipeOfBoom.safeParse([1]).success).toBe(false);
  });

  it('a tuple rest reports the failed item and checks the others', () => {
    const schema = v.array(v.tuple([v.string()]).rest(v.array(v.number())));
    const result = schema.safeParse([['a', ['x'], [1], 'no']]);
    expect(result.error!.issues.map((issue) => issue.path)).toEqual([
      [0, 1, 0],
      [0, 3],
    ]);
  });

  it('a pipe stage that passes on re-validation is reported as safeParse would', () => {
    const schema = v.array(flaky().pipe(v.number()));
    const result = schema.safeParse(['s']);
    expect(result.success).toBe(false);
    expect(result.error!.issues[0]!.code).toBe('invalid_type');
  });

  it('a superRefine inner that passes on re-validation runs the refinement', () => {
    const schema = v.array(
      flaky().superRefine((_value, ctx) => ctx.addIssue({ code: 'custom', message: 'refined' }))
    );
    const result = schema.safeParse([1]);
    expect(result.error!.issues.map((issue) => issue.message)).toEqual(['refined']);
    expect(result.error!.issues[0]!.path).toEqual([0]);
  });

  it('a discriminated union option that passes on re-validation keeps the parse error', () => {
    const schema = v.array(
      v.discriminatedUnion('t', [
        v.object({ t: v.literal('a'), k: flaky() }).strict(),
        v.object({ t: v.literal('b') }),
      ])
    );
    const result = schema.safeParse([{ t: 'a', k: 1 }]);
    expect(result.success).toBe(false);
    expect(result.error!.issues.map((issue) => issue.path)).toEqual([[0, 'k']]);
  });

  it('union option messages are still listed by locales that use them', () => {
    setLocale('de');
    const thrower = v.any().refine(() => {
      throw 'plain string';
    });
    const result = v.union([thrower, v.any().refine(() => false, 'nope')]).safeParse('x');
    expect(result.success).toBe(false);
    expect(result.error!.issues[0]!.message).toContain('plain string');
  });
});
