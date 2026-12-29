/**
 * README examples, verbatim. Every ```typescript / ```ts block of README.md is
 * reproduced below between `README` markers (imports omitted: they are hoisted
 * to the top of this file and point at the package source) and run. Names the
 * examples take for granted (`schemaA`, `invalidData`, `rawInput`, ...) are
 * declared just before each block; where a block calls a function and drops
 * the result (`describeSchema(schema)`), that function is wrapped just before
 * the block to record what it returned. The drift guard at the bottom fails
 * when the README changes without this file.
 */
import { describe, it, expect, expectTypeOf, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  v,
  z,
  vV2,
  deepPartial,
  input,
  output,
  setLocale,
  getLocale,
  type VldError,
  treeifyError,
  prettifyError,
  flattenError,
  toRetryMessage,
  describeSchema as realDescribeSchema,
  stringToNumber,
  jsonCodec,
  base64ToBytes,
  hexToBytes,
  Ok,
  Err,
  match,
  map,
  flatMap,
  tryCatch,
  isOk,
  isErr,
  unwrapOr,
  definePlugin,
  usePlugin,
  createVldKernel,
  getVldKernel,
  resetVldKernel,
} from '../../src/index';
import { string, number, object, optional, array } from '../../src/mini';
import * as core from '../../src/v4/core';
import * as mini from '../../src/v4-mini';
import * as locales from '../../src/v4/locales';
import { setLocaleAsync, preloadLocales } from '../../src/locales/lazy';

afterEach(() => {
  setLocale('en');
  vi.restoreAllMocks();
});

function captureLogs(): unknown[][] {
  const logs: unknown[][] = [];
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    logs.push(args);
  });
  return logs;
}

/** Wrap `fn` so every value it returns is also pushed to `calls`. */
function recording<A extends unknown[], R>(fn: (...args: A) => R, calls: R[]): (...args: A) => R {
  return (...args: A) => {
    const value = fn(...args);
    calls.push(value);
    return value;
  };
}

describe('README examples', () => {
  it('Quick Start', () => {
    const logs = captureLogs();
    const errors = vi.spyOn(console, 'error');
    // README:begin
    // Define schema with chainable validations
    const userSchema = v.object({
      name: v.string().min(2).max(100),
      email: v.string().email(),
      age: v.number().int().positive().optional(),
      role: v.enum('admin', 'user', 'guest').default('user'),
      tags: v.array(v.string()).min(1),
    });

    // Infer TypeScript type
    type User = v.infer<typeof userSchema>;

    // Safe parsing (no throwing)
    const result = userSchema.safeParse({
      name: 'John Doe',
      email: 'john@example.com',
      age: 28,
      tags: ['developer', 'typescript'],
    });

    if (result.success) {
      console.log('Valid data:', result.data); // Typed as User
    } else {
      console.error('Validation issues:', result.error.issues);
    }
    // README:end
    type Expected = {
      name: string;
      email: string;
      age?: number | undefined;
      role: 'admin' | 'user' | 'guest';
      tags: string[];
    };
    expectTypeOf<User>().toExtend<Expected>();
    expectTypeOf<Expected>().toExtend<User>();
    expect(errors).not.toHaveBeenCalled();
    expect(logs).toEqual([
      [
        'Valid data:',
        {
          name: 'John Doe',
          email: 'john@example.com',
          age: 28,
          role: 'user',
          tags: ['developer', 'typescript'],
        },
      ],
    ]);
    const invalid = userSchema.safeParse({ name: 'J', email: 'x', tags: [] });
    expect(invalid.success).toBe(false);
  });

  it('Primitive Validators', () => {
    // README:begin
    v.string()          // String validation
    v.number()          // Number validation
    v.int()             // Integer validation
    v.int32()           // 32-bit integer validation
    v.boolean()         // Boolean validation
    v.bigint()          // BigInt validation
    v.date()            // Date validation
    v.symbol()          // Symbol validation
    v.uint8Array()      // Uint8Array validation
    v.literal('active') // Literal value
    v.enum('admin', 'user', 'guest') // Enum values
    v.any()             // Any type
    v.unknown()         // Unknown type
    v.null()            // Null
    v.undefined()       // Undefined
    v.nullish(v.string()) // String, null or undefined
    v.void()            // Void
    v.never()           // Never
    // README:end
    expect(v.string().safeParse('a').success).toBe(true);
    expect(v.number().safeParse('1').success).toBe(false);
    expect(v.int().safeParse(1.5).success).toBe(false);
    expect(v.int32().safeParse(2 ** 31).success).toBe(false);
    expect(v.int32().safeParse(2 ** 31 - 1).success).toBe(true);
    expect(v.boolean().safeParse(false).success).toBe(true);
    expect(v.bigint().safeParse(1n).success).toBe(true);
    expect(v.date().safeParse(new Date(0)).success).toBe(true);
    expect(v.symbol().safeParse(Symbol('s')).success).toBe(true);
    expect(v.uint8Array().safeParse(new Uint8Array(1)).success).toBe(true);
    expect(v.literal('active').safeParse('inactive').success).toBe(false);
    expect(v.enum('admin', 'user', 'guest').safeParse('guest').success).toBe(true);
    expect(v.any().safeParse(Symbol('x')).success).toBe(true);
    expect(v.unknown().safeParse(undefined).success).toBe(true);
    expect(v.null().safeParse(null).success).toBe(true);
    expect(v.undefined().safeParse(null).success).toBe(false);
    expect(v.nullish(v.string()).safeParse(null).success).toBe(true);
    expect(v.nullish(v.string()).safeParse(undefined).success).toBe(true);
    expect(v.nullish(v.string()).safeParse(1).success).toBe(false);
    expect(v.void().safeParse(undefined).success).toBe(true);
    expect(v.never().safeParse(1).success).toBe(false);
  });

  it('String Formats', () => {
    // README:begin
    v.string()
      .min(3)
      .max(100)
      .email()
      .url()
      .uuid()
      .regex(/^[a-z0-9]+$/)
      .startsWith('https://')
      .endsWith('.json')
      .trim()
      .toLowerCase();

    // Top-level format helpers:
    v.email()
    v.uuid()
    v.creditCard() // Luhn checksum validated
    v.jwt()
    v.cuid()
    v.cuid2()
    v.nanoid()
    v.ulid()
    v.ipv4()
    v.ipv6()
    v.iso.date()
    v.iso.dateTime()
    // README:end
    expect(v.email().safeParse('a@b.co').success).toBe(true);
    expect(v.uuid().safeParse('123e4567-e89b-12d3-a456-426614174000').success).toBe(true);
    expect(v.creditCard().safeParse('4111111111111111').success).toBe(true);
    expect(v.creditCard().safeParse('4111111111111112').success).toBe(false);
    expect(v.ipv4().safeParse('192.168.0.1').success).toBe(true);
    expect(v.ipv6().safeParse('::1').success).toBe(true);
    expect(v.iso.date().safeParse('2026-08-17').success).toBe(true);
    expect(v.iso.dateTime().safeParse('2026-08-17T10:00:00Z').success).toBe(true);
    expect(v.string().trim().toLowerCase().parse('  ABC ')).toBe('abc');
  });

  it('Number Constraints', () => {
    // README:begin
    v.number()
      .min(0)
      .max(100)
      .int()
      .positive()
      .negative()
      .nonnegative()
      .multipleOf(5)
      .finite()
      .safe();
    // README:end
    const schema = v.number().min(0).max(100).int().nonnegative().multipleOf(5).finite().safe();
    expect(schema.safeParse(15).success).toBe(true);
    expect(schema.safeParse(16).success).toBe(false);
    expect(schema.safeParse(105).success).toBe(false);
  });

  it('Objects & Collections', () => {
    // README:begin
    // Objects
    const profileSchema = v.object({
      username: v.string().min(3),
      age: v.number().optional(),
    });

    // Object transformations
    profileSchema.partial();      // All fields optional
    profileSchema.strict();       // Reject unknown fields
    profileSchema.passthrough();  // Keep unknown fields
    profileSchema.pick('username');
    profileSchema.omit('age');
    profileSchema.extend({ bio: v.string() });

    // Arrays & Collections
    v.array(v.string()).min(1).max(10);
    v.tuple(v.string(), v.number());
    v.record(v.string(), v.number());
    v.set(v.string());
    v.map(v.string(), v.number());
    // README:end
    expect(profileSchema.partial().parse({})).toEqual({});
    expect(profileSchema.strict().safeParse({ username: 'ann', x: 1 }).success).toBe(false);
    expect(profileSchema.passthrough().parse({ username: 'ann', x: 1 })).toEqual({
      username: 'ann',
      x: 1,
    });
    expect(profileSchema.parse({ username: 'ann', x: 1 })).toEqual({ username: 'ann' });
    expect(profileSchema.pick('username').parse({ username: 'ann', age: 3 })).toEqual({
      username: 'ann',
    });
    expect(profileSchema.omit('age').parse({ username: 'ann', age: 3 })).toEqual({
      username: 'ann',
    });
    expect(profileSchema.extend({ bio: v.string() }).safeParse({ username: 'ann' }).success).toBe(
      false
    );
    expect(v.array(v.string()).min(1).max(10).safeParse([]).success).toBe(false);
    expect(v.tuple(v.string(), v.number()).parse(['a', 1])).toEqual(['a', 1]);
    expect(v.record(v.string(), v.number()).parse({ a: 1 })).toEqual({ a: 1 });
    expect(v.set(v.string()).parse(new Set(['a']))).toEqual(new Set(['a']));
    expect(v.map(v.string(), v.number()).parse(new Map([['a', 1]]))).toEqual(new Map([['a', 1]]));
  });

  it('Unions & Compositions', () => {
    const schemaA = v.object({ a: v.string() });
    const schemaB = v.object({ b: v.number() });
    // README:begin
    // Union
    v.union(v.string(), v.number());

    // Discriminated Union
    const eventSchema = v.discriminatedUnion('type',
      v.object({ type: v.literal('click'), x: v.number(), y: v.number() }),
      v.object({ type: v.literal('scroll'), offset: v.number() })
    );

    // Intersections & XOR
    v.intersection(schemaA, schemaB);
    v.xor(schemaA, schemaB);

    // Recursive / Lazy Schemas
    type Tree = { id: string; children?: Tree[] | undefined };

    const treeSchema: v.ZodType<Tree> = v.lazy(() =>
      v.object({
        id: v.string(),
        children: v.array(treeSchema).optional(),
      })
    );
    // README:end
    expect(v.union(v.string(), v.number()).safeParse(true).success).toBe(false);
    expect(eventSchema.parse({ type: 'scroll', offset: 3 })).toEqual({ type: 'scroll', offset: 3 });
    expect(eventSchema.safeParse({ type: 'click', offset: 3 }).success).toBe(false);
    expect(v.intersection(schemaA, schemaB).parse({ a: 'x', b: 1 })).toEqual({ a: 'x', b: 1 });
    expect(v.xor(schemaA, schemaB).parse({ a: 'x' })).toEqual({ a: 'x' });
    expect(v.xor(schemaA, schemaB).safeParse({ a: 'x', b: 1 }).success).toBe(false);
    const tree = { id: 'root', children: [{ id: 'leaf' }] };
    expect(treeSchema.parse(tree)).toEqual(tree);
    expect(treeSchema.safeParse({ id: 'root', children: [{ id: 1 }] }).success).toBe(false);
  });

  it('Automatic Coercion (v.coerce)', () => {
    // README:begin
    v.coerce.string().parse(123);           // "123"
    v.coerce.number().parse("42");          // 42
    v.coerce.boolean().parse("true");       // true
    v.coerce.bigint().parse("1000");        // 1000n
    v.coerce.date().parse("2026-08-17");    // Date object
    // README:end
    // The same calls again, to read what each returns
    expect(v.coerce.string().parse(123)).toBe('123');
    expect(v.coerce.number().parse('42')).toBe(42);
    expect(v.coerce.boolean().parse('true')).toBe(true);
    expect(v.coerce.bigint().parse('1000')).toBe(1000n);
    expect(v.coerce.date().parse('2026-08-17')).toEqual(new Date('2026-08-17'));
  });

  it('Refinements, Transforms & Defaults', () => {
    // README:begin
    const customSchema = v.string()
      .transform(val => val.trim())
      .refine(val => val.length >= 3, 'Must be at least 3 characters')
      .default('default_value')
      .catch('fallback_on_error');

    // SuperRefine for multi-field cross validation
    const passwordSchema = v.object({
      password: v.string().min(8),
      confirm: v.string(),
    }).superRefine((data, ctx) => {
      if (data.password !== data.confirm) {
        ctx.addIssue({
          code: 'custom',
          path: ['confirm'],
          message: 'Passwords do not match',
        });
      }
    });
    // README:end
    expect(customSchema.parse('  abc  ')).toBe('abc');
    expect(customSchema.parse(' ab ')).toBe('fallback_on_error');
    expect(customSchema.parse(undefined)).toBe('default_value');
    expect(customSchema.parse(42)).toBe('fallback_on_error');

    expect(passwordSchema.parse({ password: 'hunter22', confirm: 'hunter22' })).toEqual({
      password: 'hunter22',
      confirm: 'hunter22',
    });
    const mismatch = passwordSchema.safeParse({ password: 'hunter22', confirm: 'hunter23' });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues).toEqual([
        expect.objectContaining({ code: 'custom', path: ['confirm'], message: 'Passwords do not match' }),
      ]);
    }
  });

  it('Tree-Shakeable Mini API', () => {
    // README:begin
    const userSchema = object({
      name: string().min(2),
      age: optional(number().positive()),
      roles: array(string()),
    });
    // README:end
    expect(userSchema.parse({ name: 'Ann', roles: ['admin'] })).toEqual({
      name: 'Ann',
      roles: ['admin'],
    });
    expect(userSchema.safeParse({ name: 'A', roles: [] }).success).toBe(false);
    expect(userSchema.safeParse({ name: 'Ann', age: -1, roles: [] }).success).toBe(false);
  });

  it('Drop-in Zod Compatibility', () => {
    // README:begin
    // Replace Zod imports seamlessly
    // README:end
    expect(z).toBe(v);
    expect(typeof core.$constructor).toBe('function');
    expect(typeof mini.object).toBe('function');
    expect(typeof locales.en).toBe('function');
    const piped = v.string().pipe(v.coerce.number());
    expect(input(piped).parse('1')).toBe('1');
    expect(output(piped).parse('1')).toBe(1);
    expect(deepPartial(v.object({ a: v.object({ b: v.string() }) })).parse({ a: {} })).toEqual({
      a: {},
    });
  });

  it('CSP-Safe Validation', () => {
    // README:begin
    // Explicit opt-out of JIT (e.g. a locked-down edge runtime):
    const schema = v.compile(v.object({ id: v.string().uuid(), n: v.number() }), { JITless: true });

    schema.validate({ id: '123e4567-e89b-12d3-a456-426614174000', n: 1 }); // true - walker path
    schema.parse({ id: '123e4567-e89b-12d3-a456-426614174000', n: 1 });    // runtime parse (output semantics unchanged)
    // README:end
    expect(schema.validate({ id: '123e4567-e89b-12d3-a456-426614174000', n: 1 })).toBe(true);
    expect(schema.validate({ id: 'nope', n: 1 })).toBe(false);
    expect(schema.parse({ id: '123e4567-e89b-12d3-a456-426614174000', n: 1, extra: 1 })).toEqual({
      id: '123e4567-e89b-12d3-a456-426614174000',
      n: 1,
    });
  });

  it('LLM Structured-Output Tooling: toRetryMessage()', () => {
    const logs = captureLogs();
    // README:begin
    const schema = v.object({
      office: v.enum(['HAM', 'LYO']),
      amount: v.number().multipleOf(0.01),
      note: v.string().min(2),
    });

    const input = { office: 'HH', amount: 10.333, note: 'x' };
    const result = schema.safeParse(input);

    if (!result.success) {
      // One line per issue: where it failed, what was expected, what arrived.
      const retry = toRetryMessage(result, { input });
      console.log(retry);
      // /office: must be one of "HAM", "LYO", got "HH"
      // /amount: Number must be a multiple of 0.01, got 10.333
      // /note: Too small: expected string to have >=2 characters, got "x"
    }
    // README:end
    expect(logs).toEqual([
      [
        '/office: must be one of "HAM", "LYO", got "HH"',
        '/amount: Number must be a multiple of 0.01, got 10.333',
        '/note: Too small: expected string to have >=2 characters, got "x"',
      ].join('\n'),
    ].map((line) => [line]));
  });

  it('LLM Structured-Output Tooling: describeSchema()', () => {
    const schema = v.object({
      office: v.enum(['HAM', 'LYO']),
      amount: v.number().multipleOf(0.01),
      note: v.string().min(2),
    });
    const descriptions: string[] = [];
    const describeSchema = recording(realDescribeSchema, descriptions);
    // README:begin
    describeSchema(schema);
    // /office: one of "HAM", "LYO"
    // /amount: number, rounded to 2 decimal places
    // /note: string, at least 2 characters
    // README:end
    expect(descriptions).toEqual([
      [
        '/office: one of "HAM", "LYO"',
        '/amount: number, rounded to 2 decimal places',
        '/note: string, at least 2 characters',
      ].join('\n'),
    ]);
  });

  it('Error Handling & Formatting', () => {
    const logs = captureLogs();
    // The Quick Start schema, given data that fails three of its fields
    const userSchema = v.object({
      name: v.string().min(2).max(100),
      email: v.string().email(),
      age: v.number().int().positive().optional(),
      role: v.enum('admin', 'user', 'guest').default('user'),
      tags: v.array(v.string()).min(1),
    });
    const invalidData = { name: 'J', email: 'not-an-email', tags: [] };
    // README:begin
    const result = userSchema.safeParse(invalidData);

    if (!result.success) {
      const error = result.error as VldError;

      // Flattened field errors for forms
      const { fieldErrors, formErrors } = flattenError(error);
      console.log(fieldErrors, formErrors);

      // Human-readable CLI / console output
      console.log(prettifyError(error));

      // Nested tree structure for UI inspection
      console.log(treeifyError(error));
    }
    // README:end
    const name = 'Too small: expected string to have >=2 characters';
    const email = 'Invalid field "email": Invalid email address';
    const tags = 'Invalid field "tags": Array must have at least 1 items';
    expect(logs).toEqual([
      [{ name: [name], email: [email], tags: [tags] }, []],
      [
        [
          `\u2716 ${name}`,
          '  \u2192 at name',
          `\u2716 ${email}`,
          '  \u2192 at email',
          `\u2716 ${tags}`,
          '  \u2192 at tags',
        ].join('\n'),
      ],
      [
        {
          errors: [],
          properties: {
            name: { errors: [name] },
            email: { errors: [email] },
            tags: { errors: [tags] },
          },
        },
      ],
    ]);
  });

  it('Internationalization (i18n)', () => {
    // README:begin
    setLocale('tr'); // Turkish error messages
    setLocale('es'); // Spanish
    setLocale('de'); // German
    setLocale('ja'); // Japanese
    setLocale('fr'); // French
    // README:end
    expect(getLocale()).toBe('fr');
    setLocale('tr');
    const tr = v.string().min(5).safeParse('ab');
    setLocale('en');
    const en = v.string().min(5).safeParse('ab');
    expect(tr.success || en.success).toBe(false);
    if (!tr.success && !en.success) {
      expect(tr.error.issues[0]!.message).not.toBe(en.error.issues[0]!.message);
    }
  });

  it('Lazy Loading for Minimal Bundles', async () => {
    // README:begin
    // Loads locale on demand via dynamic import()
    await setLocaleAsync('tr');

    // Preload for SSR / warm start
    await preloadLocales(['en', 'de', 'ja']);
    // README:end
    expect(getLocale()).toBe('tr');
  });

  it('V3 Migration: Option 3 - Selective V2', () => {
    // README:begin
    // Keep V1 for simple schemas
    const s1 = v.boolean();

    // Use V2 for the hot path
    const s2 = v.stringV2().min(1).email();   // V2
    const s3 = v.arrayV2(v.stringV2());       // V2
    const s4 = v.object({ a: v.numberV2().int() });   // mixed - V2 child, V1 object
    // README:end
    expect(s1.parse(true)).toBe(true);
    expect(s2.parse('a@b.co')).toBe('a@b.co');
    expect(s2.safeParse('').success).toBe(false);
    expect(s3.parse(['x'])).toEqual(['x']);
    expect(s4.parse({ a: 1 })).toEqual({ a: 1 });
    expect(s4.safeParse({ a: 1.5 }).success).toBe(false);
  });

  it('V3 Migration: Option 1 - vV2 (README fragment, see drift guard)', () => {
    // Old (V1) and new (V3) halves of the README block, one at a time.
    const oldSchema = v.object({ email: v.string().email() });
    const newSchema = vV2.object({ email: vV2.string().email() });
    for (const schema of [oldSchema, newSchema]) {
      expect(schema.parse({ email: 'a@b.co' })).toEqual({ email: 'a@b.co' });
      expect(schema.safeParse({ email: 'nope' }).success).toBe(false);
    }
    expect(vV2.string().constructor).toBe(v.stringV2().constructor);
  });

  it('Bidirectional Codecs', () => {
    // README:begin
    // String to Number decode & encode
    const num = stringToNumber.parse('42');     // 42
    const str = stringToNumber.encode(42);       // "42"

    // JSON codec
    const json = jsonCodec();
    const parsed = json.parse('{"id":1}');
    const encoded = json.encode(parsed);

    // Binary conversions
    const bytes = base64ToBytes.parse('SGVsbG8=');
    // README:end
    expect(num).toBe(42);
    expect(str).toBe('42');
    expect(parsed).toEqual({ id: 1 });
    expect(encoded).toBe('{"id":1}');
    expect(bytes).toEqual(new Uint8Array([72, 101, 108, 108, 111]));
    expect(hexToBytes.parse('48656c6c6f')).toEqual(bytes);
  });

  it('Result Pattern', () => {
    const rawInput = '{"id":7}';
    // README:begin
    const result = tryCatch(() => JSON.parse(rawInput));

    const output = match(result, {
      ok: data => `Success: ${data.id}`,
      err: err => `Failed: ${err.message}`,
    });
    // README:end
    expect(output).toBe('Success: 7');
    const failed = tryCatch(() => JSON.parse('{'));
    expect(match(failed, { ok: () => 'ok', err: (err) => `Failed: ${err.message}` })).toMatch(
      /^Failed: /
    );
    expect(isOk(Ok(1))).toBe(true);
    expect(isErr(Err('e'))).toBe(true);
    expect(unwrapOr(map(Ok(1), (n) => n + 1), 0)).toBe(2);
    expect(unwrapOr(flatMap(Ok(1), () => Err('e')), 0)).toBe(0);
  });

  it('Plugin System', async () => {
    // README:begin
    const phonePlugin = definePlugin({
      name: 'phone-validator',
      version: '1.0.0',
      validators: {
        phone: () => v.string().regex(/^\+?[1-9]\d{1,14}$/),
      },
    });

    usePlugin(phonePlugin);
    // README:end
    const phone = getVldKernel().getValidator('phone');
    expect(phone?.safeParse('+14155550100').success).toBe(true);
    expect(phone?.safeParse('555-0100').success).toBe(false);
    // The README's import list also names createVldKernel: a private kernel
    const kernel = createVldKernel();
    kernel.use(phonePlugin);
    expect(kernel.getValidator('phone')?.parse('+14155550100')).toBe('+14155550100');
    await kernel.dispose();
    await resetVldKernel();
  });
});

/**
 * README blocks that are not a runnable module on their own, with the reason
 * and the test that covers what they show.
 */
const FRAGMENTS: Record<string, string> = {
  "// Old (still works, V1): import { v } from '@oxog/vld'; const schema = v.object({ email: v.string().email() }); // New (V3): import { vV2 as v } from '@oxog/vld'; // change the import const schema = v.object({ email: v.string().email() }); // string() now returns the V2 class; object() composes V1 and V2 children.":
    'Before/after of the same module (imports `v` and declares `schema` twice); each half runs in "V3 Migration: Option 1"',
  "import { vV2 as v } from '@oxog/vld';":
    'A lone import line; `vV2` is exercised in "V3 Migration: Option 1"',
};

describe('README drift guard', () => {
  it('every README example is reproduced verbatim in this file', () => {
    const readme = readFileSync(resolve(process.cwd(), 'README.md'), 'utf8');
    const source = readFileSync(
      resolve(process.cwd(), 'tests/readme/readme-examples.test.ts'),
      'utf8'
    );
    const collapse = (text: string) => text.replace(/\s+/g, ' ').trim();
    const normalize = (text: string) =>
      collapse(
        text
          .split('\n')
          .filter((line) => !line.startsWith('import '))
          .join('\n')
      );
    const reproduced = [...source.matchAll(/\/\/ README:begin\n([\s\S]*?)\/\/ README:end/g)].map(
      (m) => normalize(m[1]!)
    );
    const blocks = [...readme.matchAll(/```(?:typescript|ts|tsx|js|javascript)\n([\s\S]*?)```/g)].map(
      (m) => m[1]!
    );
    const fragments = blocks.filter((block) => collapse(block) in FRAGMENTS);
    for (const block of blocks) {
      if (collapse(block) in FRAGMENTS) continue;
      const code = normalize(block);
      expect(reproduced, code.slice(0, 60)).toContain(code);
    }
    expect(fragments.map(collapse)).toEqual(Object.keys(FRAGMENTS));
    expect(blocks).toHaveLength(22);
    expect(reproduced).toHaveLength(20);
  });
});
