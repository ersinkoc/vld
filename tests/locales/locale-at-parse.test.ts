/**
 * Regression tests for audit round 8, locale findings F250-F252: default
 * messages rendered in the locale active when a check fails, translated
 * invalid_type text, one object-field prefix in every locale.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { v, vV2, setLocale, registerLocale, toRetryMessage } from '../../src';
import { en } from '../../src/locales/en';
import { fieldWrapperLength, localized, messageText } from '../../src/locales/runtime';

const messages = (schema: { safeParse(input: unknown): any }, input: unknown): unknown => {
  const result = schema.safeParse(input);
  return result.success
    ? 'SUCCESS'
    : result.error.issues.map((issue: { message: string }) => issue.message);
};

afterEach(() => setLocale('en'));

describe('F250: default messages use the locale active when a check fails', () => {
  it('re-renders checks built before setLocale()', () => {
    const schema = v.object({
      name: v.string().min(3),
      tags: v.array(v.string()).min(1),
      when: v.date().min(new Date(1000)),
    });
    const v2 = vV2.number().max(1);
    setLocale('de');
    expect(messages(schema, { name: 'a', tags: ['x'], when: new Date(5000) })).toEqual([
      'Ungültiges Feld "name": String muss mindestens 3 Zeichen lang sein',
    ]);
    expect(messages(v2, 5)).toEqual(messages(vV2.number().max(1), 5));
    expect(messages(schema.shape.tags, [])).toEqual(messages(v.array(v.string()).min(1), []));
    expect(messages(schema.shape.when, new Date(0))).toEqual(
      messages(v.date().min(new Date(1000)), new Date(0))
    );
    setLocale('en');
    expect(messages(schema, { name: 'a', tags: ['x'], when: new Date(5000) })).toEqual([
      'Too small: expected string to have >=3 characters',
    ]);
  });

  it('keeps user messages as given and follows registered tables', () => {
    const custom = v.string().min(3, 'Custom stays');
    registerLocale('qu', { ...en, numberMin: (n: number) => `QU ${n}` });
    setLocale('qu');
    expect(messages(custom, 'a')).toEqual(['Custom stays']);
    expect(messages(v.number().min(3), 1)).toEqual(['QU 3']);
  });

  it('renders localized messages through messageText and String()', () => {
    const message = localized.stringMin(2);
    setLocale('de');
    expect(messageText(message)).toBe('String muss mindestens 2 Zeichen lang sein');
    setLocale('en');
    expect(String(message)).toBe('Too small: expected string to have >=2 characters');
    expect(messageText('plain')).toBe('plain');
  });
});

describe('F251: invalid_type messages follow the locale', () => {
  it('uses the locale\'s "expected X, received Y" text', () => {
    setLocale('de');
    expect(messages(v.string(), 1)).toEqual(['Ungültige Eingabe: erwartet string, erhalten Zahl']);
    expect(messages(v.object({ a: v.string().min(1) }), { a: 1 })).toEqual([
      'Ungültiges Feld "a": Ungültige Eingabe: erwartet string, erhalten Zahl',
    ]);
    expect(messages(v.undefined(), 1)).toEqual([
      'Ungültige Eingabe: erwartet undefined, erhalten Zahl',
    ]);
    expect(messages(v.nan(), 1)).toEqual(['Ungültige Eingabe: erwartet NaN, erhalten Zahl']);
    expect(v.string().safeParse(1).error?.issues[0]).toMatchObject({
      code: 'invalid_type',
      expected: 'string',
    });
  });

  it("keeps Zod's English wording in English and untranslated locales", () => {
    setLocale('sq');
    expect(messages(v.string(), 1)).toEqual(['Invalid input: expected string, received number']);
    setLocale('en');
    expect(messages(v.undefined(), 1)).toEqual([
      'Invalid input: expected undefined, received number',
    ]);
    expect(messages(v.nan(), 1)).toEqual(['Invalid input: expected NaN, received number']);
  });
});

describe('F252: one object-field prefix in every locale', () => {
  it('does not stack nested field prefixes', () => {
    const deep = v.object({ a: v.object({ b: v.string().min(3) }) });
    setLocale('de');
    expect(messages(deep, { a: { b: 'x' } })).toEqual([
      'Ungültiges Feld "b": String muss mindestens 3 Zeichen lang sein',
    ]);
    setLocale('ja');
    expect(
      messages(v.object({ c: v.array(v.object({ d: v.number().min(3) })) }), { c: [{ d: 1 }] })
    ).toEqual(['無効なフィールド「d」: 数値は3以上である必要があります']);
    expect(() => deep.parse({ a: { b: 'x' } })).toThrow(
      '無効なフィールド「a」: 文字列は3文字以上である必要があります'
    );
  });

  it('measures the wrapper of the current locale', () => {
    expect(fieldWrapperLength('Invalid field "a": x')).toBe('Invalid field "a": '.length);
    expect(fieldWrapperLength('Invalid field "a without end')).toBe(0);
    expect(fieldWrapperLength('Other')).toBe(0);
    setLocale('de');
    expect(fieldWrapperLength('Invalid field "a": x')).toBe(0);
    expect(
      toRetryMessage(v.object({ a: v.number().min(3) }).safeParse({ a: 1 }).error!)
    ).not.toContain('Ungültiges Feld');
  });
});
