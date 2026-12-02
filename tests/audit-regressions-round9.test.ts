/**
 * Regression tests for audit round 9 (findings F256+, 3.6.0): every failing
 * check is reported as in Zod 4, V2 issue shapes, mini schema-level params,
 * deepPartial keeping container config. Expected issues come from the
 * installed zod.
 */
import { describe, it, expect } from 'vitest';
import { z as Z } from 'zod';
import { v, z, vV2, deepPartial } from '../src';
import * as mini from '../src/mini';

const codes = (schema: { safeParse(input: unknown): any }, input: unknown): unknown => {
  const result = schema.safeParse(input);
  return result.success
    ? 'OK'
    : result.error.issues.map(
        (issue: { code: string; path: PropertyKey[] }) => `${issue.code}@${issue.path.join('.')}`
      );
};
const messages = (schema: { safeParse(input: unknown): any }, input: unknown): unknown => {
  const result = schema.safeParse(input);
  return result.success
    ? 'OK'
    : result.error.issues.map((issue: { message: string }) => issue.message);
};

type Make = (ns: any) => any;
const chains: [string, Make, unknown[]][] = [
  ['string min.email', (ns) => ns.string().min(3).email(), ['a', 'abc', 'a@b.co', 1]],
  ['string max.regex', (ns) => ns.string().max(2).regex(/^a+$/), ['bbb', 'b', 'aaa']],
  ['string trim.min.max', (ns) => ns.string().trim().min(3).max(1), [' ab ', 'abcd']],
  ['string abort', (ns) => ns.string().min(3, { abort: true }).email(), ['a']],
  ['email format.min', (ns) => ns.email().min(10), ['a', 'a@b.co']],
  ['number positive.int', (ns) => ns.number().positive().int(), [-1.5, 1.5, -1]],
  ['number int.min', (ns) => ns.number().int().min(5), [1.5, 1]],
  ['number gt.lt.multipleOf', (ns) => ns.number().gt(0).lt(10).multipleOf(3), [-7.5, 12, 4]],
  ['bigint gt.lt', (ns) => ns.bigint().gt(10n).lt(0n), [1n, 12n]],
  ['date min.max', (ns) => ns.date().min(new Date(1000)).max(new Date(500)), [new Date(750)]],
  [
    'refine after checks',
    (ns) =>
      ns
        .string()
        .min(3)
        .refine((s: string) => s.startsWith('x')),
    ['a'],
  ],
  [
    'refine after abort',
    (ns) =>
      ns
        .string()
        .min(3, { abort: true })
        .refine((s: string) => s.startsWith('x')),
    ['a'],
  ],
];

describe('F256: every failing check is reported (Zod 4)', () => {
  for (const [name, make, inputs] of chains) {
    it(name, () => {
      for (const input of inputs) {
        expect(codes(make(z), input)).toEqual(codes(make(Z), input));
        expect(codes(z.object({ f: make(z) }), { f: input })).toEqual(
          codes(Z.object({ f: make(Z) }), { f: input })
        );
        expect(codes(z.array(make(z)), [input, input])).toEqual(
          codes(Z.array(make(Z)), [input, input])
        );
      }
    });
  }

  it('keeps issues[0] and reports the same issues from parse()', () => {
    const schema = v.string().min(3, 'short').email('mail');
    expect(messages(schema, 'a')).toEqual(['short', 'mail']);
    expect(() => schema.parse('a')).toThrow(/short[\s\S]*mail/);
  });

  it('runs the V2 check loops the same way', () => {
    expect(codes(vV2.string().min(3).email(), 'a')).toEqual(['too_small@', 'invalid_format@']);
    expect(codes(vV2.string().min(3, { abort: true }).email(), 'a')).toEqual(['too_small@']);
    expect(codes(vV2.number().positive().int().min(5), -1.5)).toEqual([
      'too_small@',
      'invalid_type@',
    ]);
    expect(codes(vV2.date().min(new Date(1000)).max(new Date(500)), new Date(750))).toEqual([
      'too_small@',
      'too_big@',
    ]);
    expect(codes(vV2.bigint().gt(10n).lt(0n), 1n)).toEqual(['too_small@', 'too_big@']);
  });
});

describe('F257: vV2.array() element issues carry their index', () => {
  it('reports every failing element at its path, then the lower bound', () => {
    expect(codes(vV2.array(vV2.string().min(3)), ['a', 'abc', 'b'])).toEqual([
      'too_small@0',
      'too_small@2',
    ]);
    expect(codes(vV2.array(vV2.number()), [1, 'x', 'y'])).toEqual([
      'invalid_type@1',
      'invalid_type@2',
    ]);
    expect(codes(vV2.array(vV2.boolean()).min(3), [1])).toEqual(['invalid_type@0', 'too_small@']);
    expect(codes(vV2.array(vV2.string()).max(1), [1, 2])).toEqual(['too_big@']);
    expect(vV2.array(vV2.string()).length(2).safeParse(['a']).error?.issues[0]).toMatchObject({
      code: 'too_small',
      minimum: 2,
      exact: true,
    });
    expect(codes(vV2.array(vV2.number()).unique(), [1, 1])).toEqual(['custom@1']);
  });
});

describe('F258: vV2 type errors use the type message', () => {
  it("does not report the last check's message", () => {
    expect(messages(vV2.string().min(3).email(), 1)).toEqual([
      'Invalid input: expected string, received number',
    ]);
    expect(messages(vV2.number().min(3), 'x')).toEqual([
      'Invalid input: expected number, received string',
    ]);
    expect(messages(vV2.number().int('whole'), 1.5)).toEqual(['whole']);
  });
});

describe('F259: vV2 issue codes follow Zod', () => {
  it('uses invalid_format / not_multiple_of and checks lowercase()', () => {
    expect(vV2.string().startsWith('a').safeParse('b').error?.issues[0]).toMatchObject({
      code: 'invalid_format',
      format: 'starts_with',
    });
    expect(vV2.string().endsWith('a').safeParse('b').error?.issues[0]).toMatchObject({
      code: 'invalid_format',
      format: 'ends_with',
    });
    expect(vV2.string().includes('a').safeParse('b').error?.issues[0]).toMatchObject({
      code: 'invalid_format',
      format: 'includes',
    });
    expect(vV2.number().multipleOf(2).safeParse(3).error?.issues[0]).toMatchObject({
      code: 'not_multiple_of',
      divisor: 2,
    });
    expect(vV2.bigint().multipleOf(2n).safeParse(3n).error?.issues[0]).toMatchObject({
      code: 'not_multiple_of',
      divisor: 2n,
    });
    expect(vV2.string().lowercase().safeParse('ABC').success).toBe(false);
    expect(vV2.string().uppercase('up').safeParse('abc').error?.issues[0]?.message).toBe('up');
  });
});

describe('F260: @oxog/vld/mini factories honour schema-level params', () => {
  it("applies the param to the schema's own issues", () => {
    expect(messages(mini.array(mini.string(), 'Need array'), 'x')).toEqual(['Need array']);
    expect(messages(mini.object({}, { error: 'Need object' }), 'x')).toEqual(['Need object']);
    expect(messages(mini.strictObject({}, { message: 'No extras' }), { a: 1 })).toEqual([
      'No extras',
    ]);
    expect(messages(mini.looseObject({}, 'Loose'), 1)).toEqual(['Loose']);
    expect(messages(mini.enumValidator(['a'], 'Pick a'), 'b')).toEqual(['Pick a']);
    expect(messages(mini.literal('a', 'Must be a'), 'b')).toEqual(['Must be a']);
    expect(messages(mini.union([mini.string(), mini.number()], 'S or N'), true)).toEqual([
      'S or N',
    ]);
    expect(messages(mini.tuple([mini.string()], 'Need pair'), 'x')).toEqual(['Need pair']);
    expect(messages(mini.tuple([mini.string()], mini.number(), 'Rest'), 'x')).toEqual(['Rest']);
    expect(messages(mini.record(mini.string(), mini.number(), 'Need record'), 'x')).toEqual([
      'Need record',
    ]);
    expect(messages(mini.partialRecord(mini.string(), mini.number(), 'Partial'), 'x')).toEqual([
      'Partial',
    ]);
    expect(messages(mini.int('Whole'), 1.5)).toEqual(['Whole']);
    expect(messages(mini.int32('i32'), 2 ** 40)).toEqual(['i32']);
  });

  it('keeps the variadic and single-schema forms', () => {
    expect(codes(mini.tuple(mini.string(), mini.number()), ['a', 1])).toBe('OK');
    expect(codes(mini.record(mini.number()), { a: 1 })).toBe('OK');
    expect(codes(mini.partialRecord(mini.number()), {})).toBe('OK');
    expect(codes(mini.union(mini.string(), mini.number()), 1)).toBe('OK');
    expect(codes(mini.enumValidator('a', 'b'), 'b')).toBe('OK');
  });
});

describe('F261: deepPartial keeps container config', () => {
  it('keeps array/set/map size checks and error params', () => {
    const schema = deepPartial(
      z.object({
        tags: z.array(z.object({ a: z.string() }), 'Need array').min(1, 'one tag'),
        s: z.set(z.object({ a: z.string() })).min(1, 'one item'),
        m: z.map(z.string(), z.object({ a: z.number() })).max(0, 'empty map'),
        r: z.record(z.string(), z.object({ a: z.string() }), 'Need record'),
      })
    );
    expect(messages(schema, { tags: 'x' })).toEqual(['Invalid field "tags": Need array']);
    expect(messages(schema, { tags: [] })).toEqual(['Invalid field "tags": one tag']);
    expect(messages(schema, { tags: [{}] })).toBe('OK');
    expect(messages(schema, { s: new Set() })).toEqual(['Invalid field "s": one item']);
    expect(messages(schema, { m: new Map([['k', {}]]) })).toEqual(['Invalid field "m": empty map']);
    expect(messages(schema, { r: 'x' })).toEqual(['Invalid field "r": Need record']);
  });
});

describe('F256: { abort: true } on every check kind', () => {
  it('stops the checks after an aborting one', () => {
    expect(codes(v.number().min(3, { abort: true }).multipleOf(2), 1)).toEqual(['too_small@']);
    expect(codes(v.bigint().min(5n, { abort: true }).multipleOf(2n), 1n)).toEqual(['too_small@']);
    expect(
      codes(v.date().min(new Date(1000), { abort: true }).max(new Date(500)), new Date(750))
    ).toEqual(['too_small@']);
    expect(codes(v.email({ abort: true } as never).min(10), 'a')).toEqual(['invalid_format@']);
    expect(codes(v.email().min(3, { abort: true }).max(1), 'ab')).toEqual([
      'invalid_format@',
      'too_small@',
    ]);
    expect(codes(v.email().min(3).max(1), 'ab')).toEqual([
      'invalid_format@',
      'too_small@',
      'too_big@',
    ]);
    expect(codes(v.email().min(3, { abort: true }), 'a@b.co')).toBe('OK');
    expect(codes(vV2.number().min(3, { abort: true }).multipleOf(2), 1)).toEqual(['too_small@']);
  });

  it('keeps a bigint built without check metadata working', () => {
    const VldBigInt = (v.bigint() as any).constructor;
    const fast = new VldBigInt({
      checks: [(x: bigint) => x > 0n],
      jsonSchema: { exclusiveMinimum: 0n },
      errorMessage: 'positive only',
    });
    expect(messages(fast, 0n)).toEqual(['positive only']);
  });
});
