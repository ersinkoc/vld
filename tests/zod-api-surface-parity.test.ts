import * as zod from 'zod';
import { v } from '../src';

const OBJECT_PROTO_KEYS = new Set([
  'constructor',
  'toString',
  'valueOf',
  'hasOwnProperty',
  'isPrototypeOf',
  'propertyIsEnumerable',
  'toLocaleString',
  '__proto__',
  '__defineGetter__',
  '__defineSetter__',
  '__lookupGetter__',
  '__lookupSetter__',
]);

function memberNames(obj: object): Set<string> {
  const names = new Set<string>();
  let current: object | null = obj;
  while (current && current !== Object.prototype && current !== Function.prototype) {
    for (const key of Reflect.ownKeys(current)) {
      if (typeof key === 'string') names.add(key);
    }
    current = Object.getPrototypeOf(current);
  }
  return names;
}

function missingMembers(zodSchema: object, vldSchema: object): string[] {
  const vldNames = memberNames(vldSchema);
  return [...memberNames(zodSchema)]
    .filter((name) => !OBJECT_PROTO_KEYS.has(name) && !vldNames.has(name))
    .sort();
}

describe('Zod API surface parity (members)', () => {
  it('string, refined string and top-level formats expose every ZodString member', () => {
    expect(missingMembers(zod.string(), v.string())).toEqual([]);
    expect(
      missingMembers(
        zod.string().refine(() => true),
        v.string().refine(() => true)
      )
    ).toEqual([]);
    expect(missingMembers(zod.string().min(2), v.string().min(2))).toEqual([]);

    const zodFormats = [
      zod.email(),
      zod.uuid(),
      zod.url(),
      zod.ipv4(),
      zod.iso.date(),
      zod.base64(),
      zod.iban(),
    ];
    const vldFormats = [v.email(), v.uuid(), v.url(), v.ipv4(), v.iso.date(), v.base64(), v.iban()];
    for (let i = 0; i < zodFormats.length; i++) {
      expect(missingMembers(zodFormats[i]!, vldFormats[i]!)).toEqual([]);
    }
  });

  it('does not expose the internal format helper as a method', () => {
    expect(typeof (v.string() as any).format).not.toBe('function');
    expect(v.string().format).toBeNull();
  });

  it('string format getters match Zod aggregation', () => {
    const cases: Array<[string, () => any, () => any]> = [
      ['string()', () => zod.string(), () => v.string()],
      ['string().email()', () => zod.string().email(), () => v.string().email()],
      ['string().url()', () => zod.string().url(), () => v.string().url()],
      ['string().uuid()', () => zod.string().uuid(), () => v.string().uuid()],
      ['string().regex()', () => zod.string().regex(/a/), () => v.string().regex(/a/)],
      [
        'string().startsWith()',
        () => zod.string().startsWith('a'),
        () => v.string().startsWith('a'),
      ],
      ['string().lowercase()', () => zod.string().lowercase(), () => v.string().lowercase()],
      [
        'string().min(10).min(3)',
        () => zod.string().min(10).min(3),
        () => v.string().min(10).min(3),
      ],
      ['string().length(7)', () => zod.string().length(7), () => v.string().length(7)],
      [
        'string().length(7).min(9)',
        () => zod.string().length(7).min(9),
        () => v.string().length(7).min(9),
      ],
      [
        'string().max(10).length(7)',
        () => zod.string().max(10).length(7),
        () => v.string().max(10).length(7),
      ],
      [
        'string().length(7).max(5)',
        () => zod.string().length(7).max(5),
        () => v.string().length(7).max(5),
      ],
      [
        'string().nonempty().min(3)',
        () => zod.string().nonempty().min(3),
        () => v.string().nonempty().min(3),
      ],
      [
        'string().min(6).nonempty()',
        () => zod.string().min(6).nonempty(),
        () => v.string().min(6).nonempty(),
      ],
      [
        'string().email().uuid()',
        () => zod.string().email().uuid(),
        () => v.string().email().uuid(),
      ],
      [
        'string().min(3).email()',
        () => zod.string().min(3).email(),
        () => v.string().min(3).email(),
      ],
    ];

    for (const [label, zodMake, vldMake] of cases) {
      const z = zodMake();
      const s = vldMake();
      expect([label, s.format, s.minLength, s.maxLength]).toEqual([
        label,
        z.format,
        z.minLength,
        z.maxLength,
      ]);
    }
  });

  it('top-level format schemas expose format, minLength and maxLength', () => {
    const pairs: Array<[any, any]> = [
      [zod.email(), v.email()],
      [zod.uuid(), v.uuid()],
      [zod.url(), v.url()],
      [zod.httpUrl(), v.httpUrl()],
      [zod.ipv4(), v.ipv4()],
      [zod.iso.date(), v.iso.date()],
      [zod.iso.time(), v.iso.time()],
      [zod.iso.datetime(), v.iso.datetime()],
      [zod.iso.duration(), v.iso.duration()],
      [zod.base64(), v.base64()],
      [zod.iban(), v.iban()],
    ];

    for (const [z, s] of pairs) {
      expect(s.format).toBe(z.format);
      expect(s.minLength).toBe(z.minLength);
      expect(s.maxLength).toBe(z.maxLength);
    }

    const chained: Array<[any, any]> = [
      [zod.email().min(5), v.email().min(5)],
      [zod.email().max(10), v.email().max(10)],
      [zod.email().length(7), v.email().length(7)],
      [zod.email().nonempty(), v.email().nonempty()],
      [
        zod.email().min(5).min(2).min(9).max(20).max(10),
        v.email().min(5).min(2).min(9).max(20).max(10),
      ],
      [zod.email().length(7).min(9), v.email().length(7).min(9)],
      [zod.email().length(7).max(5), v.email().length(7).max(5)],
      [zod.email().min(5).trim(), v.email().min(5).trim()],
      [zod.email().min(5).describe('mail'), v.email().min(5).describe('mail')],
    ];

    for (const [z, s] of chained) {
      expect([s.format, s.minLength, s.maxLength]).toEqual([z.format, z.minLength, z.maxLength]);
    }

    expect(v.httpUrl().safeParse('x').error?.issues[0]?.format).toBe('url');
  });

  it('refine() forwards every string method, format getter and bounds', () => {
    const refined = v
      .string()
      .refine((s) => s.startsWith('a'), 'must start with a')
      .normalize()
      .slugify();
    expect(refined.parse('  Ab C  ')).toBe('ab-c');
    expect(refined.safeParse('  zb c  ').success).toBe(false);

    const withFormat = v
      .string()
      .email()
      .refine((s) => !s.startsWith('x'));
    expect(withFormat.format).toBe('email');
    expect(withFormat.safeParse('a@b.com').success).toBe(true);
    expect(withFormat.safeParse('x@b.com').success).toBe(false);

    const formatRefined = v
      .email()
      .refine((s) => s.length > 0)
      .min(4);
    expect([formatRefined.format, formatRefined.minLength]).toEqual(['email', 4]);
    expect(formatRefined.safeParse('a@b').success).toBe(false);
  });

  it('superRefine() and check() forward the string and container API', () => {
    const refined = v.string().superRefine((value, ctx) => {
      if (value.length < 2) ctx.addIssue({ code: 'custom', message: 'too short', path: [] });
    });
    expect(refined.format).toBeNull();
    expect(refined.email().format).toBe('email');
    const bounded = refined.min(4);
    expect(bounded.minLength).toBe(4);
    expect(refined.maxLength).toBeNull();
    expect(bounded.safeParse('ab').success).toBe(false);
    expect(refined.slugify().parse(' Hello World ')).toBe('hello-world');
    expect(refined.safeParse('a').success).toBe(false);

    const checked = v.string().check((payload) => {
      if (payload.value.length < 2) {
        payload.issues.push({ code: 'custom', message: 'short', path: [] });
      }
    });
    expect(checked.min(3).parse('abc')).toBe('abc');
    expect(checked.email().format).toBe('email');
    expect(checked.safeParse('a').success).toBe(false);
    expect(checked.safeParse('a@b.com').success).toBe(true);

    const number = v.number().superRefine(() => {});
    expect(number.format).toBeNull();
    expect(number.isInt).toBe(false);
    expect(number.min(2).minValue).toBe(2);
    expect(v.number().describe('n').safe().parse(5)).toBe(5);

    const object = v.object({ a: v.string() }).superRefine(() => {});
    expect(object.shape.a).toBeDefined();
    expect(object.loose().parse({ a: 'x', extra: 1 })).toEqual({ a: 'x', extra: 1 });
    expect(object.exactPartial().parse({})).toEqual({});
    expect(object.safeExtend({ b: v.number() }).parse({ a: 'x', b: 1 })).toEqual({
      a: 'x',
      b: 1,
    });
    expect(
      v
        .object({ a: v.string() })
        .refine(() => true)
        .safeExtend({ b: v.number() })
        .parse({ a: 'x', b: 2 })
    ).toEqual({ a: 'x', b: 2 });

    const describedArray = v.array(v.string()).describe('list');
    expect(describedArray.unwrap().parse('x')).toBe('x');
    expect(
      v
        .array(v.string())
        .superRefine(() => {})
        .unwrap()
        .parse('y')
    ).toBe('y');
  });

  it('xor exposes options', () => {
    const xor = v.xor([v.string(), v.number()]);
    expect(xor.options).toHaveLength(2);
    expect(xor.options).toBe(xor.getOptions());
    expect(xor.safeParse(1).success).toBe(true);
    expect(xor.safeParse(true).success).toBe(false);
  });

  it('catch exposes unwrap() and removeCatch()', () => {
    const inner = v.string().min(2);
    const caught = inner.catch('fallback');
    expect(caught.unwrap()).toBe(inner);
    expect(caught.removeCatch()).toBe(inner);
    expect(caught.parse(1)).toBe('fallback');
  });

  it('pipe, transform, preprocess, codec and stringbool expose in/out', () => {
    const input = v.string();
    const output = v.number();
    const pipe = v.pipe(input, output);
    expect(pipe.in).toBe(input);
    expect(pipe.out).toBe(output);

    const transformed = input.transform((s) => s.length);
    expect(transformed.in).toBe(input);
    expect(transformed.out).toBe(transformed.out);
    expect(transformed.out.parse('abc')).toBe(3);
    expect(transformed.out.safeParse('abcd')).toEqual({ success: true, data: 4 });
    expect(transformed.out.in.safeParse('abc')).toEqual({ success: true, data: 'abc' });

    const inner = v.string();
    const pre = v.preprocess((value) => String(value), inner);
    expect(pre.out).toBe(inner);
    expect(pre.in).toBe(pre.in);
    expect(pre.in.parse(5)).toBe('5');
    expect(pre.safeParse(5).success).toBe(true);

    const codec = v.codec(v.string(), v.number(), {
      decode: (s) => Number(s),
      encode: (n) => String(n),
    });
    expect(codec.in.safeParse('42').success).toBe(true);
    expect(codec.out.safeParse(42).success).toBe(true);
    expect(codec.out.safeParse('42').success).toBe(false);

    const bool = v.stringbool();
    expect(bool.in).toBe(bool.in);
    expect(bool.out).toBe(bool.out);
    expect(bool.in.parse('true')).toBe('true');
    expect(bool.in.safeParse(true).success).toBe(false);
    expect(bool.out.parse(true)).toBe(true);
    expect(bool.out.safeParse('true').success).toBe(false);
  });

  it('strategy/method parity: catch, pipe, codec and xor match zod shapes', () => {
    const zCatch = zod.string().catch('x');
    const vCatch = v.string().catch('x');
    expect(typeof vCatch.unwrap).toBe('function');
    expect(typeof vCatch.removeCatch).toBe('function');
    expect(vCatch.unwrap().parse('a')).toBe(zCatch.unwrap().parse('a'));
    expect(vCatch.removeCatch().parse('a')).toBe(zCatch.removeCatch().parse('a'));

    const zPipe = zod.string().transform((s) => s.length);
    const vPipe = v.string().transform((s) => s.length);
    expect(vPipe.in.parse('abc')).toBe(zPipe.in.parse('abc'));
    expect(vPipe.out.parse('abcd')).toBe((zPipe.out as any).parse('abcd'));

    const zPre = zod.preprocess((x) => String(x), zod.string());
    const vPre = v.preprocess((x) => String(x), v.string());
    expect(vPre.in.parse(5)).toBe((zPre.in as any).parse(5));
    expect(vPre.out.parse('5')).toBe(zPre.out.parse('5'));

    const zStringbool = zod.stringbool();
    const vStringbool = v.stringbool();
    expect(vStringbool.in.parse('true')).toBe(zStringbool.in.parse('true'));
    expect(vStringbool.out.parse(true)).toBe(zStringbool.out.parse(true));
    expect(vStringbool.in.safeParse(1).success).toBe(zStringbool.in.safeParse(1).success);
    expect(vStringbool.out.safeParse('true').success).toBe(
      zStringbool.out.safeParse('true').success
    );

    expect(v.xor([v.string(), v.number()]).options.length).toBe(
      zod.xor([zod.string(), zod.number()]).options.length
    );
  });
});
