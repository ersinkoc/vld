import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import * as reference from 'zod/mini';
import { z as zod } from 'zod';
import * as mini from '../src/mini';
import { z } from '../src/index';
import * as v4Locales from '../src/v4/locales';

describe('functional length checks', () => {
  it('checks arrays without imposing the standalone string validator', async () => {
    const message = 'wrong size';
    for (const kind of ['minLength', 'maxLength', 'length'] as const) {
      const expected = reference.array(reference.string()).check(reference[kind](1, message));
      const actual = mini.array(mini.string()).check(mini[kind](1, message));
      for (const sample of [[], ['x'], ['x', 'y']]) {
        const wanted = expected.safeParse(sample);
        for (const parsed of [actual.safeParse(sample), await actual.safeParseAsync(sample)]) {
          expect(parsed.success ? parsed.data : parsed.error.issues).toEqual(
            wanted.success ? wanted.data : wanted.error.issues
          );
        }
      }
    }
    expect(z.array(z.string()).check(z.maxLength(1)).parse(['a'])).toEqual(['a']);
    expect(z.string().check(z.minLength(2)).safeParse('a').success).toBe(false);
    expect(mini._default(mini.string(), () => 'fallback').parse(undefined)).toBe('fallback');
  });
});

describe('Zod locale factories', () => {
  it('exposes every Zod locale through both entrypoints', () => {
    for (const name of Object.keys(zod.locales) as (keyof typeof zod.locales)[]) {
      expect(z.locales[name]).toBe(v4Locales[name]);
      expect(z.locales[name]().localeError).toBeTypeOf('function');
    }
  });

  it('uses the configured Turkish locale on existing schemas', () => {
    const pairs = [
      [z.string(), zod.string(), null],
      [z.string().min(3), zod.string().min(3), 'a'],
      [z.string().max(1), zod.string().max(1), 'ab'],
      [z.string().email(), zod.string().email(), 'bad'],
      [z.number().min(2), zod.number().min(2), 1],
      [z.number().max(2), zod.number().max(2), 3],
      [z.array(z.string()).min(1), zod.array(zod.string()).min(1), []],
      [z.array(z.string()).max(0), zod.array(zod.string()).max(0), ['a']],
    ] as const;
    expect(z.locales.en().localeError({ code: 'invalid_type', expected: 'string', input: 1 })).toBe(
      'Invalid input: expected string, received number'
    );
    const tr = z.locales.tr();
    const ref = zod.locales.tr();
    try {
      z.config(tr);
      zod.config(ref);
      for (const [actual, expected, input] of pairs) {
        const issues = expected.safeParse(input).error!.issues;
        expect(actual.safeParse(input).error!.issues).toEqual(issues);
        expect(
          tr.localeError({ ...issues[0], input } as Parameters<typeof tr.localeError>[0])
        ).toBe(issues[0]!.message);
      }
      expect(tr.localeError({ code: 'custom' })).toBeUndefined();
      expect(z.string('custom').safeParse(42).error!.issues[0]!.message).toBe('custom');
    } finally {
      z.config(z.locales.en());
      zod.config(zod.locales.en());
    }
  });
});

it('matches localized Zod type names for primitive and built-in inputs', () => {
  const values = [
    null,
    undefined,
    'abc',
    false,
    1,
    [],
    {},
    1n,
    Symbol(),
    new Date(0),
    new Map(),
    new Set(),
    NaN,
    Infinity,
    -Infinity,
    () => 1,
  ];
  const types = [
    'string',
    'number',
    'boolean',
    'bigint',
    'date',
    'array',
    'object',
    'symbol',
    'map',
    'set',
    'function',
    'nan',
    'nonoptional',
    'int',
    'tuple',
    'record',
    'null',
    'undefined',
    'never',
    'void',
    'file',
  ];
  const mismatches: unknown[] = [];
  try {
    for (const name of Object.keys(zod.locales) as (keyof typeof zod.locales)[]) {
      const actual = z.locales[name]();
      const referenceLocale = zod.locales[name]();
      z.config(actual);
      zod.config(referenceLocale);
      for (const input of values) {
        expect(z.string().safeParse(input).error?.issues).toEqual(
          zod.string().safeParse(input).error?.issues
        );
        for (const expected of types) {
          const issue = { code: 'invalid_type' as const, expected, input };
          const message = actual.localeError(issue);
          const wanted = referenceLocale.localeError(issue);
          if (message !== wanted) mismatches.push({ name, expected, input, message, wanted });
        }
      }
    }
    expect(mismatches.slice(0, 3)).toEqual([]);
  } finally {
    z.config(z.locales.en());
    zod.config(zod.locales.en());
  }
});

it('matches parsed invalid_type issues in all built-in Zod locales', () => {
  const values = [
    null,
    undefined,
    'abc',
    false,
    1,
    [],
    {},
    new Date(0),
    new Date(NaN),
    new Map(),
    new Set(),
    NaN,
    Infinity,
    -Infinity,
  ];
  const schemas = [
    'string',
    'number',
    'date',
    'null',
    'undefined',
    'void',
    'never',
    'nan',
  ] as const;
  const mismatches: unknown[] = [];
  try {
    for (const name of Object.keys(zod.locales) as (keyof typeof zod.locales)[]) {
      z.config(z.locales[name]());
      zod.config(zod.locales[name]());
      for (const key of schemas) {
        const actual = z[key]();
        const referenceSchema = zod[key]();
        for (const input of values) {
          const left = actual.safeParse(input);
          const right = referenceSchema.safeParse(input);
          if (!isDeepStrictEqual(left.error?.issues, right.error?.issues)) {
            mismatches.push({
              name,
              key,
              input,
              actual: left.error?.issues,
              expected: right.error?.issues,
            });
          }
        }
      }
    }
    expect(mismatches.slice(0, 3)).toEqual([]);
  } finally {
    z.config(z.locales.en());
    zod.config(zod.locales.en());
  }
});
