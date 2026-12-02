/**
 * Regression tests for audit round 8 (findings F253+): Zod-style schema-level
 * error params and per-issue message functions. Expected issue fields were
 * taken from Zod 4.6.7. The locale findings F250-F252 are in
 * tests/locales/locale-at-parse.test.ts.
 */
import { describe, it, expect } from 'vitest';
import { v, z } from '../src';

const messages = (schema: { safeParse(input: unknown): any }, input: unknown): unknown => {
  const result = schema.safeParse(input);
  return result.success
    ? 'SUCCESS'
    : result.error.issues.map((issue: { message: string }) => issue.message);
};

describe('F253: Zod-style schema-level error params', () => {
  it("applies them to the schema's own issues", () => {
    expect(messages(z.enum(['a'], { message: 'Pick a' }), 'b')).toEqual(['Pick a']);
    expect(messages(z.enum({ A: 'a' }, 'Native'), 'b')).toEqual(['Native']);
    expect(messages(z.literal('a', { error: 'Must be a' }), 'b')).toEqual(['Must be a']);
    expect(messages(z.union([z.string(), z.number()], { message: 'S or N' }), true)).toEqual([
      'S or N',
    ]);
    expect(messages(z.object({}, { error: 'Need object' }), 'x')).toEqual(['Need object']);
    expect(messages(z.strictObject({}, { message: 'No extras' }), { a: 1 })).toEqual(['No extras']);
    expect(messages(z.looseObject({}, 'Loose'), 1)).toEqual(['Loose']);
    expect(messages(z.array(z.string(), { message: 'Need array' }), 'x')).toEqual(['Need array']);
    expect(messages(z.tuple([z.string()], { message: 'Need pair' }), [])).toEqual(['Need pair']);
    expect(messages(z.tuple([z.string()], z.number(), 'Rest tuple'), 'x')).toEqual(['Rest tuple']);
    expect(messages(z.record(z.string(), z.number(), { message: 'Need record' }), 'x')).toEqual([
      'Need record',
    ]);
    expect(messages(z.partialRecord(z.enum(['a']), z.number(), 'Partial'), 'x')).toEqual([
      'Partial',
    ]);
    expect(messages(z.int({ message: 'Whole number' }), 1.5)).toEqual(['Whole number']);
    expect(messages(z.int('Whole'), 'x')).toEqual(['Whole']);
    expect(messages(z.string().lowercase({ message: 'lower!' }), 'A')).toEqual(['lower!']);
    expect(messages(z.email().uppercase('upper!'), 'a@b.co')).toEqual(['upper!']);
  });

  it('calls message functions per issue with the input', () => {
    const fn = (iss: { input?: unknown }) =>
      iss.input === undefined ? 'Required' : `Bad ${JSON.stringify(iss.input)}`;
    expect(messages(z.enum(['a'], { error: fn }), 'b')).toEqual(['Bad "b"']);
    expect(messages(z.object({ role: z.enum(['a'], { error: fn }) }), {})).toEqual([
      'Invalid field "role": Required',
    ]);
    expect(messages(z.union([z.string()], { error: fn }), 1)).toEqual(['Bad 1']);
  });

  it('ignores anything that is not an error param', () => {
    expect(messages(z.object({}, {} as never), 'x')).toEqual(messages(z.object({}), 'x'));
    expect(messages(z.enum(['a'], { other: 1 } as never), 'b')).toEqual(
      messages(z.enum(['a']), 'b')
    );
    expect(messages(z.union([z.string()], 5 as never), 1)).toEqual(['Invalid input']);
    expect(messages(z.tuple([z.string()], z.number()), ['a', 'b'])).toEqual(
      messages(z.tuple([z.string()]).rest(z.number()), ['a', 'b'])
    );
  });
});

describe('F254: refine()/superRefine() keep lowercase()/uppercase() as checks', () => {
  it('rejects instead of transforming', () => {
    const refined = v.string().refine(() => true);
    const superRefined = v.string().superRefine(() => undefined);
    expect(refined.lowercase().safeParse('ABC').success).toBe(false);
    expect(refined.uppercase('upper!').safeParse('abc').error?.issues[0]?.message).toBe('upper!');
    expect(superRefined.lowercase().safeParse('ABC').success).toBe(false);
    expect(superRefined.uppercase().parse('ABC')).toBe('ABC');
    expect(refined.toLowerCase().parse('ABC')).toBe('abc');
  });

  it('passes non-string bases through', () => {
    expect((v.number().refine(() => true) as any).lowercase().parse(1)).toBe(1);
    expect((v.number().refine(() => true) as any).uppercase().parse(1)).toBe(1);
    expect((v.number().superRefine(() => undefined) as any).lowercase().parse(1)).toBe(1);
    expect((v.number().superRefine(() => undefined) as any).uppercase().parse(1)).toBe(1);
  });
});

describe('F255: size-check message functions see the failing issue', () => {
  const fn = (iss: { code?: unknown; minimum?: unknown; maximum?: unknown; exact?: unknown }) =>
    `${String(iss.code)} min=${String(iss.minimum)} max=${String(iss.maximum)} exact=${String(iss.exact)}`;

  it('reports the direction, bound and exact: true', () => {
    expect(messages(z.array(z.string()).length(2, { error: fn }), ['a'])).toEqual([
      'too_small min=2 max=undefined exact=true',
    ]);
    expect(messages(z.array(z.string()).length(2, { error: fn }), ['a', 'b', 'c'])).toEqual([
      'too_big min=undefined max=2 exact=true',
    ]);
    expect(messages(z.set(z.string()).size(1, { error: fn }), new Set())).toEqual([
      'too_small min=1 max=undefined exact=true',
    ]);
    expect(
      messages(z.map(z.string(), z.number()).size(0, { error: fn }), new Map([['a', 1]]))
    ).toEqual(['too_big min=undefined max=0 exact=true']);
    expect(messages(z.date().min(new Date(1000), { error: fn }), new Date(0))).toEqual([
      'too_small min=1000 max=undefined exact=undefined',
    ]);
    expect(messages(z.bigint().gt(3n, { error: fn }), 1n)).toEqual([
      'too_small min=3 max=undefined exact=undefined',
    ]);
    expect(messages(v.file().max(1, { error: fn }), { size: 5, type: 'a/b' })).toEqual([
      'too_big min=undefined max=1 exact=undefined',
    ]);
  });

  it('passes the input, also on the async path', async () => {
    expect(
      messages(
        z.array(z.string()).min(2, (iss) => `len ${(iss.input as unknown[]).length}`),
        ['a']
      )
    ).toEqual(['len 1']);
    const result = await z.array(z.string()).length(2, { error: fn }).safeParseAsync(['a']);
    expect(result.error?.issues[0]?.message).toBe('too_small min=2 max=undefined exact=true');
  });
});
