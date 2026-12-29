/**
 * Regression tests for the 3.4.1 patch. Each block names the bug it protects;
 * expected issue fields follow Zod 4.6 (error maps receive the issue + input).
 */
import { describe, it, expect } from 'vitest';
import { v, vV2, z, type VldError, email, custom } from '../src';
import * as mini from '../src/mini';
import { VldNumber } from '../src/validators/number';
import {
  resolveErrorMessage,
  optionalErrorMessage,
  applyIssueMessage,
  applyTypeError,
} from '../src/validators/base';

const messages = (result: { success: boolean; error?: VldError | undefined }): string[] =>
  result.success ? [] : result.error!.issues.map((issue) => issue.message);

describe('3.4.1: v.setV2Mode() is deprecated and only sets the flag', () => {
  it('sets v.useV2 without swapping the v.* factories', () => {
    try {
      v.setV2Mode(true);
      expect(v.useV2).toBe(true);
      expect(v.string().constructor.name).toBe('VldString');
      expect(v.number().constructor.name).toBe('VldNumber');
    } finally {
      v.setV2Mode(false);
    }
    expect(v.useV2).toBe(false);
  });
});

describe('3.4.1: message functions receive the issue (Zod error-map shape)', () => {
  it('number checks: minimum / maximum / inclusive / input', () => {
    expect(
      messages(
        v
          .number()
          .min(18, { error: (iss) => `min ${iss.minimum}` })
          .safeParse(5)
      )
    ).toEqual(['min 18']);
    expect(
      messages(
        v
          .number()
          .min(18, ({ minimum }: { minimum: number }) => `min ${minimum}`)
          .safeParse(5)
      )
    ).toEqual(['min 18']);
    expect(
      messages(
        v
          .number()
          .max(1, { error: (iss) => `${iss.code} ${iss.maximum} ${iss.inclusive} ${iss.input}` })
          .safeParse(5)
      )
    ).toEqual(['too_big 1 true 5']);
    expect(
      messages(
        v
          .number()
          .gt(5, { error: (iss) => `${iss.code} ${iss.minimum} ${iss.inclusive}` })
          .safeParse(5)
      )
    ).toEqual(['too_small 5 false']);
    expect(
      messages(
        v
          .number()
          .lt(5, { error: (iss) => `${iss.maximum} ${iss.inclusive}` })
          .safeParse(5)
      )
    ).toEqual(['5 false']);
    expect(
      messages(
        v
          .number()
          .multipleOf(3, { error: (iss) => `div ${iss.divisor} in ${iss.input}` })
          .safeParse(4)
      )
    ).toEqual(['div 3 in 4']);
    expect(
      messages(
        v
          .number()
          .int({ error: (iss) => `${iss.code} ${iss.expected}` })
          .safeParse(1.5)
      )
    ).toEqual(['invalid_type int']);
    expect(
      messages(
        v
          .number()
          .uint32({ error: (iss) => `${iss.code} ${iss.maximum}` })
          .safeParse(2 ** 33)
      )
    ).toEqual(['too_big 4294967295']);
    expect(
      messages(
        v
          .number()
          .even({ error: (iss) => `even? ${iss.input}` })
          .safeParse(3)
      )
    ).toEqual(['even? 3']);
  });

  it('number fast paths (positive, positive + int) call the function too', () => {
    expect(
      messages(
        v
          .number()
          .positive({ error: (iss) => `gt ${iss.minimum} ${iss.inclusive} ${iss.input}` })
          .safeParse(-1)
      )
    ).toEqual(['gt 0 false -1']);
    expect(
      v
        .number()
        .positive({ error: () => 'p' })
        .parse(2)
    ).toBe(2);
    expect(() =>
      v
        .number()
        .positive({ error: () => 'p' })
        .parse(-2)
    ).toThrow('p');
    const positiveInt = v
      .number()
      .positive({ error: () => 'not positive' })
      .int({ error: (iss) => `int ${iss.input}` });
    expect(messages(positiveInt.safeParse(1.5))).toEqual(['int 1.5']);
    expect(messages(positiveInt.safeParse(-1))).toEqual(['not positive']);
    expect(() => positiveInt.parse(-1)).toThrow('not positive');
    // Inside an object the known-number path runs the same checks.
    expect(
      messages(
        v
          .object({ age: v.number().min(18, { error: (iss) => `min ${iss.minimum}` }) })
          .safeParse({ age: 3 })
      )
    ).toEqual(['min 18']);
  });

  it('string checks: code / origin / format / input', () => {
    expect(
      messages(
        v
          .string()
          .min(3, { error: (iss) => `${iss.code}:${iss.minimum}:${iss.input}` })
          .safeParse('a')
      )
    ).toEqual(['too_small:3:a']);
    expect(
      messages(
        v
          .string()
          .max(2, { error: (iss) => `${iss.origin}:${iss.maximum}:${iss.inclusive}` })
          .safeParse('abc')
      )
    ).toEqual(['string:2:true']);
    expect(
      messages(
        v
          .string()
          .length(2, { error: (iss) => `exact ${iss.exact}` })
          .safeParse('abc')
      )
    ).toEqual(['exact true']);
    expect(
      messages(
        v
          .string()
          .email({ error: (iss) => `${iss.format} ${iss.input}` })
          .safeParse('x')
      )
    ).toEqual(['email x']);
    expect(
      messages(
        v
          .string()
          .regex(/^a/, { error: (iss) => `${iss.format} ${iss.pattern}` })
          .safeParse('b')
      )
    ).toEqual(['regex /^a/']);
    expect(
      messages(
        v
          .string()
          .time({ error: (iss) => `time ${iss.input}` })
          .safeParse('x')
      )
    ).toEqual(['time x']);
    expect(
      messages(
        v
          .string()
          .startsWith('a', (iss) => `starts ${iss.input}`)
          .safeParse('b')
      )
    ).toEqual(['starts b']);
    expect(() =>
      v
        .string()
        .min(3, () => 'short')
        .parse('a')
    ).toThrow('short');
  });

  it('V2 checks (number, string, date, bigint, array) call the function per issue', () => {
    expect(
      messages(
        vV2
          .number()
          .min(18, { error: (iss) => `min ${iss.minimum} got ${iss.input}` })
          .safeParse(5)
      )
    ).toEqual(['min 18 got 5']);
    expect(
      messages(
        vV2
          .string()
          .min(
            3,
            ({ minimum, input }: { minimum: number; input: string }) =>
              `min ${minimum} got ${input}`
          )
          .safeParse('a')
      )
    ).toEqual(['min 3 got a']);
    expect(
      messages(
        vV2
          .date()
          .min(new Date(1000), { error: (iss) => `early ${iss.input instanceof Date}` })
          .safeParse(new Date(0))
      )
    ).toEqual(['early true']);
    expect(
      messages(
        vV2
          .bigint()
          .positive({ error: (iss) => `pos ${String(iss.input)}` })
          .safeParse(-1n)
      )
    ).toEqual(['pos -1']);
    const arr = vV2.array(vV2.string());
    expect(
      messages(
        arr
          .min(2, { error: (iss) => `min ${iss.minimum} len ${(iss.input as unknown[]).length}` })
          .safeParse(['a'])
      )
    ).toEqual(['min 2 len 1']);
    expect(
      messages(arr.max(1, { error: (iss) => `max ${iss.maximum}` }).safeParse(['a', 'b']))
    ).toEqual(['max 1']);
    // 3.6.0: exact is true and the bound is maximum/minimum, as on v.array() and in Zod.
    expect(
      messages(
        arr
          .length(1, { error: (iss) => `exact ${iss.exact} max ${iss.maximum}` })
          .safeParse(['a', 'b'])
      )
    ).toEqual(['exact true max 1']);
    expect(
      messages(arr.unique({ error: (iss) => `dup ${iss.code}` }).safeParse(['a', 'a']))
    ).toEqual(['dup custom']);
  });

  it('V2 date / bigint / array checks accept { message } objects (no longer an object as the message)', () => {
    expect(
      messages(vV2.date().min(new Date(1000), { message: 'too early' }).safeParse(new Date(0)))
    ).toEqual(['too early']);
    expect(messages(vV2.bigint().max(1n, { message: 'too big' }).safeParse(5n))).toEqual([
      'too big',
    ]);
    expect(messages(vV2.array(vV2.number()).min(2, { message: 'too few' }).safeParse([1]))).toEqual(
      ['too few']
    );
    expect(messages(vV2.date().max(new Date(0)).safeParse(new Date(1000)))).toEqual([
      'Date must be <= 1970-01-01T00:00:00.000Z',
    ]);
  });

  it('string format schemas (v.email() and its chained checks)', () => {
    expect(messages(email({ error: (iss) => `bad ${iss.input}` }).safeParse('x'))).toEqual([
      'bad x',
    ]);
    expect(
      email({ error: () => 'bad' })
        .min(1)
        .safeParse('a@b.co').success
    ).toBe(true);
    expect(
      email({ error: () => 'bad' })
        .trim()
        .safeParse(' x ').success
    ).toBe(false);
    const e = email();
    expect(
      messages(e.min(50, { error: (iss) => `min ${iss.minimum}` }).safeParse('a@b.co'))
    ).toEqual(['min 50']);
    expect(
      messages(e.max(2, { error: (iss) => `max ${iss.maximum}` }).safeParse('a@b.co'))
    ).toEqual(['max 2']);
    expect(
      messages(e.length(2, { error: (iss) => `len ${iss.code}` }).safeParse('a@b.co'))
    ).toEqual(['len too_big']);
    expect(
      messages(e.length(20, { error: (iss) => `len ${iss.code}` }).safeParse('a@b.co'))
    ).toEqual(['len too_small']);
    expect(
      messages(
        v
          .stringFormat('any', () => true)
          .nonempty({ error: (iss) => `empty ${iss.minimum}` })
          .safeParse('')
      )
    ).toEqual(['empty 1']);
    expect(
      messages(e.regex(/^z/, { error: (iss) => `re ${iss.pattern}` }).safeParse('a@b.co'))
    ).toEqual(['re /^z/']);
    expect(
      messages(e.startsWith('z', { error: (iss) => `sw ${iss.format}` }).safeParse('a@b.co'))
    ).toEqual(['sw starts_with']);
    expect(
      messages(e.endsWith('z', { error: (iss) => `ew ${iss.format}` }).safeParse('a@b.co'))
    ).toEqual(['ew ends_with']);
    expect(
      messages(e.includes('z', { error: (iss) => `in ${iss.format}` }).safeParse('a@b.co'))
    ).toEqual(['in includes']);
  });

  it('v.custom(fn, { error }) receives the input', () => {
    expect(
      messages(
        custom((x) => x === 1, { error: (iss) => `custom ${iss.code} ${iss.input}` }).safeParse(2)
      )
    ).toEqual(['custom custom 2']);
  });

  it('a message function that throws or returns nothing keeps the default; safeParse never throws', () => {
    const throwing = v.number().min(18, () => {
      throw new Error('boom');
    });
    expect(messages(throwing.safeParse(5))).toEqual(['Too small: expected number to be >=18']);
    expect(
      messages(
        v
          .number()
          .max(1, { error: () => undefined })
          .safeParse(5)
      )
    ).toEqual(['Too big: expected number to be <=1']);
    expect(
      messages(
        v
          .number()
          .max(1, { error: () => '' })
          .safeParse(5)
      )
    ).toEqual(['Too big: expected number to be <=1']);
    expect(
      messages(
        v
          .number()
          .max(1, { error: () => ({ message: 'obj msg' }) })
          .safeParse(5)
      )
    ).toEqual(['obj msg']);
    expect(
      messages(
        vV2
          .string()
          .min(3, (iss: { input: string }) => iss.input.toUpperCase())
          .safeParse('a')
      )
    ).toEqual(['A']);
  });

  it('build-time resolution gets the static issue fields', () => {
    expect(
      resolveErrorMessage((iss) => `m ${iss.minimum}`, 'fb', { code: 'too_small', minimum: 3 })
    ).toBe('m 3');
    expect(resolveErrorMessage({ error: 'e' }, 'fb')).toBe('e');
    expect(resolveErrorMessage({ message: 'm' }, 'fb')).toBe('m');
    expect(resolveErrorMessage({}, 'fb')).toBe('fb');
    expect(resolveErrorMessage(undefined, 'fb')).toBe('fb');
    expect(optionalErrorMessage(undefined)).toBeUndefined();
    expect(optionalErrorMessage({})).toBeUndefined();
    expect(optionalErrorMessage('x')).toBe('x');
    const issue = { code: 'custom' as const, path: [], message: 'keep' };
    expect(applyIssueMessage(issue, undefined, 1)).toBe(issue);
    expect(applyTypeError(issue, undefined, 1).message).toBe('keep');
  });
});

describe('3.4.1: factory-level error params (v.string("msg") / v.string({ error }))', () => {
  it('sets the invalid_type message of the primitive factories', () => {
    expect(messages(v.string({ error: 'Name is required' }).safeParse(1))).toEqual([
      'Name is required',
    ]);
    expect(messages(v.string('msg').safeParse(1))).toEqual(['msg']);
    expect(() => v.string('msg').parse(1)).toThrow('msg');
    expect(messages(v.number({ message: 'num!' }).safeParse('x'))).toEqual(['num!']);
    expect(messages(v.number({ message: 'num!' }).safeParse(NaN))).toEqual(['num!']);
    expect(messages(v.boolean('bool!').safeParse(1))).toEqual(['bool!']);
    expect(() => v.boolean('bool!').parse(1)).toThrow('bool!');
    expect(messages(v.bigint({ error: 'big!' }).safeParse(1))).toEqual(['big!']);
    expect(messages(v.date('date!').safeParse('x'))).toEqual(['date!']);
    expect(messages(v.date('date!').safeParse(new Date('x')))).toEqual(['date!']);
    expect(v.string('msg').parse('ok')).toBe('ok');
    expect(v.boolean('bool!').safeParse(true).success).toBe(true);
  });

  it('a function receives the issue with input (Zod "Required" pattern)', () => {
    const name = v.string({
      error: (iss) => (iss.input === undefined ? 'Required' : 'Not a string'),
    });
    expect(messages(name.safeParse(undefined))).toEqual(['Required']);
    expect(messages(name.safeParse(1))).toEqual(['Not a string']);
    expect(messages(v.object({ name }).safeParse({}))).toEqual(['Invalid field "name": Required']);
    expect(messages(v.object({ name }).safeParse({ name: 1 }))).toEqual([
      'Invalid field "name": Not a string',
    ]);
    expect(v.object({ name }).parse({ name: 'Ada' })).toEqual({ name: 'Ada' });
  });

  it('survives chaining and applies inside containers', () => {
    expect(messages(v.string('str!').min(3).safeParse(1))).toEqual(['str!']);
    expect(messages(v.string('str!').min(3).safeParse('a'))).toEqual([
      'Too small: expected string to have >=3 characters',
    ]);
    expect(messages(v.number('num!').int().positive().safeParse('x'))).toEqual(['num!']);
    expect(messages(v.bigint('big!').positive().safeParse(1))).toEqual(['big!']);
    expect(messages(v.date('date!').min(new Date(0)).safeParse('x'))).toEqual(['date!']);
    expect(messages(v.array(v.number('num!')).safeParse([1, 'x']))).toEqual(['num!']);
    expect(messages(v.tuple([v.boolean('bool!')]).safeParse(['x']))).toEqual(['bool!']);
    expect(messages(v.record(v.string(), v.string('str!')).safeParse({ a: 1 }))).toEqual(['str!']);
    expect(messages(v.object({ b: v.boolean({ error: 'bool!' }) }).safeParse({ b: 1 }))).toEqual([
      'Invalid field "b": bool!',
    ]);
    expect(messages(v.object({ n: v.bigint('big!') }).safeParse({ n: 1 }))).toEqual([
      'Invalid field "n": big!',
    ]);
    expect(messages(v.object({ d: v.date('date!') }).safeParse({ d: new Date('x') }))).toEqual([
      'Invalid field "d": date!',
    ]);
    expect(messages(z.string('z!').optional().safeParse(1))).toEqual(['z!']);
  });

  it('keeps the simple fast path when no param is given', () => {
    expect(v.string().isSimple).toBe(true);
    expect(v.string('x').isSimple).toBe(false);
    expect(v.number().isSimple).toBe(true);
    expect(v.number('x').isSimple).toBe(false);
    expect(v.boolean().isSimple).toBe(true);
    expect(v.boolean('x').isSimple).toBe(false);
    expect(v.bigint().isSimple).toBe(true);
    expect(v.bigint('x').isSimple).toBe(false);
    expect(VldNumber.create().positive().isSimple).toBe(false);
  });

  it('is available from @oxog/vld/mini', () => {
    expect(messages(mini.string('s!').safeParse(1))).toEqual(['s!']);
    expect(messages(mini.number('n!').safeParse('x'))).toEqual(['n!']);
    expect(messages(mini.boolean('b!').safeParse(1))).toEqual(['b!']);
    expect(messages(mini.bigint('g!').safeParse(1))).toEqual(['g!']);
    expect(messages(mini.date('d!').safeParse(1))).toEqual(['d!']);
  });
});

describe('3.4.1: v.ZodType<T> input defaults to unknown (Zod)', () => {
  it('accepts a recursive v.lazy() schema', () => {
    type Node = { value: number; children: Node[] };
    const node: v.ZodType<Node> = v.lazy(() =>
      v.object({ value: v.number(), children: v.array(node) })
    );
    const zNode: z.ZodType<Node> = z.lazy(() =>
      z.object({ value: z.number(), children: z.array(zNode) })
    );
    const plain: v.ZodType<string> = v.string();
    const explicit: v.ZodType<string, any, string> = v.string();
    expect(node.parse({ value: 1, children: [{ value: 2, children: [] }] })).toEqual({
      value: 1,
      children: [{ value: 2, children: [] }],
    });
    expect(zNode.safeParse({ value: 'x', children: [] }).success).toBe(false);
    expect(plain.parse('a')).toBe('a');
    expect(explicit.parse('b')).toBe('b');
  });
});

describe('3.4.1: vV2.enum() variadic form and ip({ version })', () => {
  it('vV2.enum("a", "b") accepts every listed value', () => {
    const variadic = vV2.enum('a', 'b');
    expect(variadic.parse('b')).toBe('b');
    expect(variadic.safeParse('c').success).toBe(false);
    expect(vV2.enum(['a', 'b']).parse('b')).toBe('b');
  });

  it('string().ip({ version }) restricts the family (V1 and V2)', () => {
    expect(v.string().ip({ version: 'v4' }).safeParse('::1').success).toBe(false);
    expect(v.string().ip({ version: 'v4' }).safeParse('1.2.3.4').success).toBe(true);
    expect(v.string().ip({ version: 'v6' }).safeParse('1.2.3.4').success).toBe(false);
    expect(v.string().ip({ version: 'v6', message: 'v6 only' }).safeParse('1.2.3.4')).toMatchObject(
      { success: false }
    );
    expect(
      messages(v.string().ip({ version: 'v6', message: 'v6 only' }).safeParse('1.2.3.4'))
    ).toEqual(['v6 only']);
    expect(v.string().ip({ message: 'any ip' }).safeParse('::1').success).toBe(true);
    expect(vV2.string().ip({ version: 'v4' }).safeParse('::1').success).toBe(false);
    expect(vV2.string().ip({ version: 'v6' }).safeParse('::1').success).toBe(true);
    expect(vV2.string().ip({ version: 'v6' }).safeParse('1.2.3.4').success).toBe(false);
    expect(vV2.string().ip().safeParse('1.2.3.4').success).toBe(true);
  });
});
