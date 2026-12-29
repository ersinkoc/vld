/**
 * Regression tests for audit round 7 (findings F248+). Each block names the finding it protects;
 * expected issue fields were taken from Zod 4.6.7.
 */
import { describe, it, expect } from 'vitest';
import { v, z } from '../src';

const messages = (schema: { safeParse(input: unknown): any }, input: unknown): unknown => {
  const result = schema.safeParse(input);
  return result.success
    ? 'SUCCESS'
    : result.error.issues.map((issue: { message: string }) => issue.message);
};

describe('F248: Zod-style error params on array/set/map/date/bigint/file checks', () => {
  it('uses { message } and { error } as the issue message', () => {
    expect(messages(z.array(z.string()).nonempty({ message: 'Pick one' }), [])).toEqual([
      'Pick one',
    ]);
    expect(messages(z.array(z.string()).min(2, { error: 'two' }), ['a'])).toEqual(['two']);
    expect(messages(z.array(z.string()).max(1, { message: 'one' }), ['a', 'b'])).toEqual(['one']);
    expect(messages(z.array(z.string()).length(1, { message: 'exactly' }), [])).toEqual([
      'exactly',
    ]);
    expect(messages(z.array(z.string()).between(1, 2, { message: 'range' }), [])).toEqual([
      'range',
    ]);
    expect(messages(z.array(z.string()).unique({ message: 'dupe' }), ['a', 'a'])).toEqual(['dupe']);
    expect(messages(z.set(z.string()).nonempty({ message: 'need' }), new Set())).toEqual(['need']);
    expect(messages(z.set(z.string()).size(1, { error: 'one' }), new Set())).toEqual(['one']);
    expect(
      messages(z.map(z.string(), z.number()).max(0, { message: 'none' }), new Map([['a', 1]]))
    ).toEqual(['none']);
    expect(messages(z.date().max(new Date(0), { message: 'late' }), new Date(5))).toEqual(['late']);
    expect(messages(z.date().past({ message: 'past' }), new Date(Date.now() + 1e9))).toEqual([
      'past',
    ]);
    expect(messages(z.bigint().positive({ message: 'pos' }), 0n)).toEqual(['pos']);
    expect(messages(z.bigint().multipleOf(2n, { error: 'even' }), 3n)).toEqual(['even']);
    expect(messages(v.file().max(1, { message: 'big' }), { size: 5, type: 'a/b' })).toEqual([
      'big',
    ]);
    expect(
      messages(v.file().mime('image/png', { message: 'png' }), { size: 5, type: 'a/b' })
    ).toEqual(['png']);
  });

  it('does not make safeParse throw inside an object', () => {
    const schema = z.object({
      tags: z.array(z.string()).min(1, { message: 'Pick one' }),
      when: z.date().min(new Date(1000), { error: 'early' }),
      n: z.bigint().max(1n, { message: 'big' }),
    });
    expect(messages(schema, { tags: [], when: new Date(0), n: 5n })).toEqual([
      'Pick one',
      'Invalid field "when": early',
      'Invalid field "n": big',
    ]);
  });

  it('calls message functions with the check issue fields', () => {
    expect(
      messages(
        z
          .array(z.string())
          .min(2, { error: (iss) => `min ${String(iss.minimum)} ${String(iss.origin)}` }),
        []
      )
    ).toEqual(['min 2 array']);
    expect(
      messages(
        z
          .array(z.string())
          .length(2, (iss) => `${String(iss.code)} ${String(iss.minimum ?? iss.maximum)}`),
        []
      )
    ).toEqual(['too_small 2']);
    expect(
      messages(
        z.set(z.string()).max(0, (iss) => `max ${String(iss.maximum)}`),
        new Set(['a'])
      )
    ).toEqual(['max 0']);
    expect(
      messages(
        z.map(z.string(), z.number()).size(1, (iss) => `size ${String(iss.minimum)}`),
        new Map()
      )
    ).toEqual(['size 1']);
    expect(
      messages(
        z.bigint().gt(3n, { error: (iss) => `gt ${String(iss.minimum)} ${String(iss.inclusive)}` }),
        1n
      )
    ).toEqual(['gt 3 false']);
    expect(
      messages(
        z.bigint().lt(0n, (iss) => `lt ${String(iss.maximum)} ${String(iss.inclusive)}`),
        1n
      )
    ).toEqual(['lt 0 false']);
    expect(
      messages(
        z.bigint().multipleOf(4n, (iss) => `div ${String(iss.divisor)}`),
        1n
      )
    ).toEqual(['div 4']);
    expect(
      messages(
        z.date().min(new Date(1000), (iss) => `min ${String(iss.minimum)}`),
        new Date(0)
      )
    ).toEqual(['min 1000']);
    expect(
      messages(
        v.file().min(10, (iss) => `min ${String(iss.minimum)}`),
        { size: 1, type: 'a/b' }
      )
    ).toEqual(['min 10']);
  });

  it('keeps the default message for empty params and plain strings as before', () => {
    expect(messages(z.array(z.string()).min(1, 'plain'), [])).toEqual(['plain']);
    expect(messages(z.array(z.string()).min(1, ''), [])).toEqual([
      'Too small: expected array to have >=1 items',
    ]);
    expect(messages(z.array(z.string()).min(1, {}), [])).toEqual([
      'Too small: expected array to have >=1 items',
    ]);
    expect(
      messages(
        z.array(z.string()).min(1, () => undefined),
        []
      )
    ).toEqual(['Too small: expected array to have >=1 items']);
    expect(messages(z.set(z.string()).nonempty(), new Set())).toEqual(['Set cannot be empty']);
    expect(messages(v.file().max(1, {}), { size: 5, type: 'a/b' })).toEqual([
      'File size must not exceed 1 bytes',
    ]);
  });
});

describe('F249: string length() too_big issue carries maximum and inclusive', () => {
  it('reports maximum/inclusive like max() and Zod', () => {
    const issue = v.string().length(2).safeParse('abc').error?.issues[0];
    expect(issue).toMatchObject({ code: 'too_big', origin: 'string', maximum: 2, inclusive: true });
    expect(v.string().length(0).safeParse('x').error?.issues[0]).toMatchObject({
      code: 'too_big',
      maximum: 0,
      inclusive: true,
    });
  });

  it('passes maximum to a message function', () => {
    const schema = v
      .string()
      .length(2, { error: (iss) => `${iss.code} ${String(iss.maximum ?? iss.minimum)}` });
    expect(messages(schema, 'abc')).toEqual(['too_big 2']);
    expect(messages(schema, 'a')).toEqual(['too_small 2']);
  });
});
