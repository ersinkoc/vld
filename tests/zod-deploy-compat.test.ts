import { z, getLocale, setLocale } from '../src';
import { tr } from '../src/locales/tr';
import { z as reference } from 'zod';
import * as mini from 'zod/v4-mini';

describe('Zod application compatibility', () => {
  it('keeps object inputs, mutable outputs and concrete field schemas distinct', () => {
    const settings = z
      .object({
        days: z.number().default(7),
        names: z.array(z.string()).optional(),
        port: z.string().transform(Number),
      })
      .strict();
    const input: z.input<typeof settings> = { port: '80' };
    const output: z.infer<typeof settings> = settings.parse(input);
    output.days = 14;
    expect(output.port).toBe(80);
    expect(settings.shape.days.removeDefault().min(1).safeParse(0).success).toBe(false);
    expect(settings.shape.names.unwrap().min(1).safeParse([]).success).toBe(false);
    const check = (value: string, ctx: z.RefinementCtx) => {
      if (!value) ctx.addIssue({ code: 'custom', message: 'name required' });
    };
    expect(z.string().superRefine(check).safeParse('').success).toBe(false);
    const checkTypes = () => {
      // @ts-expect-error the transform takes a string
      input.port = 80;
      // @ts-expect-error array elements must be strings
      input.names = [1];
      // @ts-expect-error defaults are present on output
      output.days = undefined;
    };
    void checkTypes;
  });

  it('keeps the custom issue message and carries the key in the path', async () => {
    const page = z.object({
      monitorIds: z
        .array(z.number())
        .refine((ids) => new Set(ids).size === ids.length, 'each monitor once'),
    });
    const data = { monitorIds: [1, 1] };
    for (const result of [page.safeParse(data), await page.safeParseAsync(data)]) {
      expect(result.error?.issues[0]).toMatchObject({
        path: ['monitorIds'],
        message: 'each monitor once',
      });
    }
    expect(() => page.parse(data)).toThrow('each monitor once');
  });

  it('preserves defaults and discriminated inputs through composition', () => {
    const base = z.object({ source: z.literal('upload'), tags: z.array(z.string()).default([]) });
    const upload = base.extend({ enabled: z.boolean().optional().default(false) });
    const request = z.discriminatedUnion('source', [
      upload,
      z.object({ source: z.literal('remote') }),
    ]);
    const input: z.input<typeof request> = { source: 'upload' };
    if (input.source === 'upload') input.tags = ['a'];
    const result = upload.parse(input);
    const enabled: boolean = result.enabled;
    result.tags.push('b');
    expect(enabled).toBe(false);
    expect(result.tags).toEqual(['a', 'b']);
    expect(
      z
        .string()
        .transform((s): string | undefined => (s === 'x' ? undefined : s))
        .default('fallback')
        .parse('x')
    ).toBe('fallback');
  });

  it('renders the input of transformed schemas and rejects invalid schema objects', () => {
    const body = z
      .object({ name: z.string() })
      .refine((value) => !!value.name)
      .transform((value) => value.name);
    expect(z.toJSONSchema(body, { io: 'input', unrepresentable: 'any' })).toMatchObject({
      type: 'object',
      properties: { name: { type: 'string' } },
    });
    expect(() => z.toJSONSchema({ _zod: {} } as unknown as z.ZodType)).toThrow();
  });

  it('works through a separate Zod Mini installation like the MCP SDK', async () => {
    const tool = z.object({ id: z.number().int().positive().optional() });
    const foreign = tool as unknown as mini.ZodMiniType;
    const options = { target: 'draft-7', io: 'input' } as const;
    expect(mini.toJSONSchema(foreign, options)).toEqual(z.toJSONSchema(tool, options));
    expect(mini.safeParse(foreign, {})).toEqual({ success: true, data: {} });
    expect(mini.encode(foreign, { id: 2 })).toEqual({ id: 2 });
    expect(await mini.encodeAsync(foreign, { id: 3 })).toEqual({ id: 3 });
    expect((await mini.safeParseAsync(foreign, { id: 0 })).error?.issues[0]?.path).toEqual(['id']);
  });

  it.each(['input', 'output'] as const)('renders registered components for %s', (io) => {
    const child = z.object({ name: z.string().default('app') });
    const registry = z.registry<{ id: string }>();
    registry.add(z.object({ items: z.array(child), item: child.optional() }), { id: 'List' });
    registry.add(child, { id: 'Child' });
    const refChild = reference.object({ name: reference.string().default('app') });
    const refRegistry = reference.registry<{ id: string }>();
    refRegistry.add(
      reference.object({ items: reference.array(refChild), item: refChild.optional() }),
      { id: 'List' }
    );
    refRegistry.add(refChild, { id: 'Child' });
    const uri = (id: string) => '#/components/schemas/' + id;
    expect(z.toJSONSchema(registry, { io, uri })).toEqual(
      reference.toJSONSchema(refRegistry, { io, uri })
    );
    registry.remove(child);
    expect(Object.keys(z.toJSONSchema(registry).schemas)).toEqual(['List']);
    registry.clear();
    expect(z.toJSONSchema(registry)).toEqual({ schemas: {} });
  });
});

describe('Zod object check failures', () => {
  it('continues a cross-field check with the parsed siblings after a range failure', async () => {
    const schema = z.object({ a: z.number().min(30), b: z.number() }).superRefine((value, ctx) => {
      if (value.b === 4) ctx.addIssue({ code: 'custom', path: ['b'], message: 'bad b' });
    });
    const data = { a: 5, b: 4 };
    for (const result of [schema.safeParse(data), await schema.safeParseAsync(data)]) {
      expect(result.error?.issues.map((issue) => issue.path)).toEqual([['a'], ['b']]);
      expect(result.error?.issues[1]?.message).toBe('bad b');
    }
    expect(() => schema.parse(data)).toThrow('bad b');
    expect(schema.safeParse({ a: '5', b: 4 }).error?.issues).toHaveLength(1);
  });

  it('uses defaults and transformed fields once and skips aborted checks', () => {
    let calls = 0;
    const schema = z
      .object({
        a: z.number().min(30).default(60),
        b: z.number().default(4),
        c: z.string().transform((s) => {
          calls++;
          return s.length;
        }),
      })
      .superRefine((value, ctx) => {
        if (value.a === 5 && value.b === 4 && value.c === 1) ctx.addIssue('combined');
      });
    expect(schema.safeParse({ a: 5, c: 'x' }).error?.issues).toHaveLength(2);
    expect(calls).toBe(1);
    const aborted = z
      .object({ a: z.string().min(3, { abort: true }) })
      .superRefine((_, ctx) => ctx.addIssue('unexpected'));
    expect(aborted.safeParse({ a: 'x' }).error?.issues).toHaveLength(1);
  });

  it('keeps explicit check messages unchanged across nested object paths', async () => {
    const release = z
      .object({ version: z.string().regex(/^\d+[a-z0-9._-]*$/, 'A release tag') })
      .strict();
    const schema = z.object({ release });
    const data = { release: { version: 'latest' } };
    for (const result of [schema.safeParse(data), await schema.safeParseAsync(data)]) {
      expect(result.error?.issues[0]).toMatchObject({
        path: ['release', 'version'],
        message: 'A release tag',
      });
    }
    expect(
      z.object({ a: z.number().min(30, { error: () => 'too low' }) }).safeParse({ a: 1 }).error
        ?.issues[0]?.message
    ).toBe('too low');
  });
});

describe('Zod English default messages', () => {
  it('reports the received type for array inputs, with overrides taking precedence', async () => {
    const schema = z.object({}).array();
    const expected = reference.object({}).array();
    for (const value of ['nope', 1, false, {}, null, undefined]) {
      const issues = expected.safeParse(value).error?.issues;
      expect(schema.safeParse(value).error?.issues).toEqual(issues);
      expect((await schema.safeParseAsync(value)).error?.issues).toEqual(issues);
    }
    expect(
      z.array(z.number(), { error: 'Custom array' }).safeParse('nope').error?.issues[0]?.message
    ).toBe('Custom array');
  });

  it('keeps the minimum and hostname issues in order with the full field path', async () => {
    const host = /^[a-z]+\.[a-z]+$/;
    const message = 'must be a valid hostname';
    const route = z.object({ host: z.string().min(3).max(253).regex(host, message) });
    const ref = reference.object({ host: reference.string().min(3).max(253).regex(host, message) });
    const input = { host: 'ab' };
    const expected = ref
      .safeParse(input)
      .error?.issues.map(({ message, path }) => ({ message, path }));
    for (const result of [route.safeParse(input), await route.safeParseAsync(input)]) {
      expect(result.error?.issues.map(({ message, path }) => ({ message, path }))).toEqual(
        expected
      );
    }
    expect(z.object({ route }).safeParse({ route: input }).error?.issues[0]).toMatchObject({
      path: ['route', 'host'],
      message: 'Too small: expected string to have >=3 characters',
    });
  });
});

describe('Zod bound and regex issues', () => {
  const cases = [
    [z.string().max(2), reference.string().max(2), 'abc'],
    [z.string().length(2), reference.string().length(2), 'x'],
    [z.string().length(2), reference.string().length(2), 'abc'],
    [z.string().regex(/ab/i), reference.string().regex(/ab/i), 'a'],
    [z.string().regex(/ab/i, 'custom'), reference.string().regex(/ab/i, 'custom'), 'a'],
    [z.number().positive(), reference.number().positive(), 0],
    [z.number().negative(), reference.number().negative(), 0],
    [z.number().nonnegative(), reference.number().nonnegative(), -1],
    [z.number().nonpositive(), reference.number().nonpositive(), 1],
    [z.number().gt(2), reference.number().gt(2), 2],
    [z.number().lt(2), reference.number().lt(2), 2],
    [z.number().min(2), reference.number().min(2), 1],
    [z.number().max(2), reference.number().max(2), 3],
    [z.array(z.string()).min(1), reference.array(reference.string()).min(1), []],
    [z.array(z.string()).max(0), reference.array(reference.string()).max(0), ['a']],
    [z.array(z.string()).length(1), reference.array(reference.string()).length(1), []],
    [z.array(z.string()).length(0), reference.array(reference.string()).length(0), ['a']],
  ] as const;
  it.each(cases)('matches complete sync and async issues #%#', async (schema, ref, input) => {
    const expected = ref.safeParse(input).error!.issues;
    expect(schema.safeParse(input).error?.issues).toEqual(expected);
    expect((await schema.safeParseAsync(input)).error?.issues).toEqual(expected);
    const nested = z.object({ field: schema });
    const data = { field: input };
    const issues = reference.object({ field: ref }).safeParse(data).error!.issues;
    expect(nested.safeParse(data).error?.issues).toEqual(issues);
    expect((await nested.safeParseAsync(data)).error?.issues).toEqual(issues);
  });
});

it('resolves length and regex messages in the active locale at parse time', () => {
  const saved = getLocale();
  const schema = z.string().length(2).regex(/ab/i);
  const items = z.array(z.string()).length(1);
  try {
    setLocale('tr');
    expect(schema.safeParse('x').error?.issues.map((i) => i.message)).toEqual([
      tr.stringLength(2),
      tr.stringRegex,
    ]);
    expect(items.safeParse([]).error?.issues[0]?.message).toBe(tr.arrayLength(1));
  } finally {
    setLocale(saved);
  }
});

describe('Zod format and normalized field failures', () => {
  it('keeps the email pattern, default message and size issue on nested optional fields', async () => {
    const data = { email: 'x'.repeat(260) };
    const schema = z.object({ email: z.email().max(255).optional() });
    const ref = reference.object({ email: reference.email().max(255).optional() });
    const expected = ref.safeParse(data).error!.issues;
    expect(schema.safeParse(data).error?.issues).toEqual(expected);
    expect((await schema.safeParseAsync(data)).error?.issues).toEqual(expected);
    expect(z.string().email().safeParse('x').error?.issues).toEqual(
      reference.string().email().safeParse('x').error?.issues
    );
    const custom = z.email({ pattern: /abc/i, error: 'bad address' }).max(5);
    const customRef = reference.email({ pattern: /abc/i, error: 'bad address' }).max(5);
    expect(custom.safeParse('x').error?.issues).toEqual(customRef.safeParse('x').error?.issues);
    expect(z.toJSONSchema(custom).pattern).toBe('abc');
  });

  it('passes the normalized value once to the refinement after a failed maximum', async () => {
    const data = '  ' + 'x'.repeat(260) + '  ';
    const seen: string[] = [];
    const schema = z
      .string()
      .trim()
      .max(200)
      .refine((v) => {
        seen.push(v);
        return false;
      }, 'bad');
    const ref = reference
      .string()
      .trim()
      .max(200)
      .refine(() => false, 'bad');
    const issues = ref.safeParse(data).error!.issues;
    expect(schema.safeParse(data).error?.issues).toEqual(issues);
    expect((await schema.safeParseAsync(data)).error?.issues).toEqual(issues);
    expect(seen).toEqual([data.trim(), data.trim()]);
    const aborted = z
      .string()
      .trim()
      .max(2, { abort: true })
      .refine(() => false, 'bad');
    expect(aborted.safeParse(data).error?.issues).toHaveLength(1);
    expect(schema.safeParse(1).error?.issues).toHaveLength(1);
    expect(seen).toHaveLength(2);
  });

  it('passes an empty normalized string to sync and async superRefine', async () => {
    const schema = z
      .string()
      .trim()
      .min(1)
      .superRefine((v, ctx) => {
        if (v === '') ctx.addIssue('empty');
      });
    for (const result of [schema.safeParse(' '), await schema.safeParseAsync(' ')]) {
      expect(result.error?.issues.map((i) => i.message)).toEqual([
        'Too small: expected string to have >=1 characters',
        'empty',
      ]);
    }
  });
});

describe('Zod string operation order and format error precedence', () => {
  const cases = [
    [
      z
        .string()
        .min(2)
        .max(4)
        .trim()
        .refine((v) => v === 'abc', 'must equal abc'),
      reference
        .string()
        .min(2)
        .max(4)
        .trim()
        .refine((v) => v === 'abc', 'must equal abc'),
      ' abc ',
    ],
    [z.string().trim().max(4), reference.string().trim().max(4), ' abc '],
    [z.string().min(2).trim().min(2), reference.string().min(2).trim().min(2), ' '],
    [
      z.string().regex(/^A/).toUpperCase().regex(/^A/).toLowerCase(),
      reference.string().regex(/^A/).toUpperCase().regex(/^A/).toLowerCase(),
      'a',
    ],
    [z.email().max(6).trim(), reference.email().max(6).trim(), 'a@b.co '],
    [
      z.email({ pattern: /abc/i, error: 'bad address' }).max(5),
      reference.email({ pattern: /abc/i, error: 'bad address' }).max(5),
      'a.b@example.com',
    ],
    [z.email('bad').max(3, 'shorter'), reference.email('bad').max(3, 'shorter'), 'xxxx'],
    [
      z.email({ error: (i) => i.code }).max(3),
      reference.email({ error: (i) => i.code }).max(3),
      'xxxx',
    ],
    [z.email(), reference.email(), null],
    [z.email('bad').optional(), reference.email('bad').optional(), 123],
  ] as const;
  it.each(cases)('matches root and nested parsing #%#', async (schema, ref, value) => {
    const expected = ref.safeParse(value);
    const nested = reference.object({ field: ref }).safeParse({ field: value });
    for (const result of [schema.safeParse(value), await schema.safeParseAsync(value)]) {
      expect(result.success).toBe(expected.success);
      expect(result.data).toEqual(expected.data);
      expect(result.error?.issues).toEqual(expected.error?.issues);
    }
    const obj = z.object({ field: schema });
    for (const result of [
      obj.safeParse({ field: value }),
      await obj.safeParseAsync({ field: value }),
    ]) {
      expect(result.success).toBe(nested.success);
      expect(result.data).toEqual(nested.data);
      expect(result.error?.issues).toEqual(nested.error?.issues);
    }
  });
});

it('resolves check errors only at failure and falls back when a callback has no message', () => {
  const calls: unknown[] = [];
  const schema = z
    .string('schema')
    .max(3, {
      error: (i) => {
        calls.push(i.input);
        return undefined;
      },
    })
    .trim();
  expect(schema.parse(' ok')).toBe('ok');
  expect(calls).toEqual([]);
  expect(schema.safeParse(' abc ').error?.issues[0]?.message).toBe('schema');
  expect(calls).toEqual([' abc ']);
  const email = z.email('address').max(3, { error: () => undefined });
  const ref = reference.email('address').max(3, { error: () => undefined });
  expect(email.safeParse('xxxx').error?.issues).toEqual(ref.safeParse('xxxx').error?.issues);
});

describe('Zod object and record type errors', () => {
  it.each([null, undefined, false, 42, 'abc', []].map((input) => ({ input })))(
    'matches invalid input #%#',
    async ({ input }) => {
      for (const [schema, ref] of [
        [z.object({}), reference.object({})],
        [
          z.record(z.string(), z.string()),
          reference.record(reference.string(), reference.string()),
        ],
        [
          z.object({}, { error: (i) => (i.input === undefined ? 'missing' : 'wrong') }),
          reference.object({}, { error: (i) => (i.input === undefined ? 'missing' : 'wrong') }),
        ],
      ] as const) {
        const expected = ref.safeParse(input).error!.issues;
        expect(schema.safeParse(input).error?.issues).toEqual(expected);
        expect((await schema.safeParseAsync(input)).error?.issues).toEqual(expected);
        expect(schema.safeEncode(input as never).error?.issues).toEqual(expected);
        expect((await schema.safeEncodeAsync(input as never)).error?.issues).toEqual(expected);
        const data = { child: input };
        const parent = z.object({ child: schema });
        const expectedNested = reference.object({ child: ref }).safeParse(data).error!.issues;
        expect(parent.safeParse(data).error?.issues).toEqual(expectedNested);
        expect(parent.safeEncode(data as never).error?.issues).toEqual(expectedNested);
        expect((await parent.safeEncodeAsync(data as never)).error?.issues).toEqual(expectedNested);
      }
    }
  );
});

describe('Zod choice and format errors', () => {
  it.each([
    [z.enum(['a', 'b']), reference.enum(['a', 'b'])],
    [z.enum(['a', 'a']), reference.enum(['a', 'a'])],
    [z.literal(3n), reference.literal(3n)],
    [z.literal(['abc', 'xyz']), reference.literal(['abc', 'xyz'])],
    [z.literal(null), reference.literal(null)],
    [z.url(), reference.url()],
    [z.string().url(), reference.string().url()],
    [z.string().datetime(), reference.string().datetime()],
    [z.string().date(), reference.string().date()],
    [z.string().time(), reference.string().time()],
    [z.string().duration(), reference.string().duration()],
    [z.iso.date(), reference.iso.date()],
    [z.iso.datetime(), reference.iso.datetime()],
    [z.iso.time(), reference.iso.time()],
    [z.iso.duration(), reference.iso.duration()],
  ] as const)('reports matching issues #%#', async (schema, ref) => {
    const value = 'invalid';
    expect(schema.safeParse(value).error?.issues).toEqual(ref.safeParse(value).error?.issues);
    const data = { field: value };
    expect((await z.object({ field: schema }).safeParseAsync(data)).error?.issues).toEqual(
      reference.object({ field: ref }).safeParse(data).error?.issues
    );
  });
  it.each(['date', 'datetime', 'time', 'duration'] as const)('emits ISO %s patterns', (format) => {
    expect(z.toJSONSchema(z.iso[format]())).toEqual(
      reference.toJSONSchema(reference.iso[format]())
    );
  });
});

it('keeps localized enum and literal messages after switching locale', () => {
  const saved = getLocale();
  const choice = z.enum(['red', 'blue']);
  const literal = z.literal(3n);
  const multiple = z.literal(['red', 'blue']);
  try {
    setLocale('tr');
    expect(choice.safeParse('green').error?.issues[0]?.message).toBe(
      tr.enumExpected(['red', 'blue'], '"green"')
    );
    expect(literal.safeParse(undefined).error?.issues[0]?.message).toBe(
      tr.literalExpected('"3"', 'undefined')
    );
    expect(multiple.safeParse('green').error?.issues[0]?.message).toBe(
      tr.literalExpected('["red","blue"]', '"green"')
    );
  } finally {
    setLocale(saved);
  }
});

it('keeps the complete path when encoding a failing catchall', async () => {
  const schema = z.object({}).catchall(z.object({ key: z.string() }));
  const data = { extra: { key: null } };
  const ref = reference.object({}).catchall(reference.object({ key: reference.string() }));
  const expected = ref.safeEncode(data as never).error!.issues;
  expect(schema.safeEncode(data as never).error?.issues).toEqual(expected);
  expect((await schema.safeEncodeAsync(data as never)).error?.issues).toEqual(expected);
});

it('propagates non-validation exceptions from fields during encoding', async () => {
  const schema = z.object({ key: z.string() });
  const failure = new Error('unreadable field');
  const data = {
    get key(): string {
      throw failure;
    },
  };
  expect(() => schema.encode(data)).toThrow(failure);
  await expect(schema.encodeAsync(data)).rejects.toBe(failure);
});

describe('URL output and format bounds', () => {
  const filters = { hostname: /^example\.com$/, protocol: /^https$/ };
  it.each([
    [z.url(), reference.url()],
    [z.string().url(), reference.string().url()],
    [z.httpUrl(), reference.httpUrl()],
    [z.url({ protocol: /^https?$/ }), reference.url({ protocol: /^https?$/ })],
    [z.url(filters), reference.url(filters)],
    [z.string().url(filters), reference.string().url(filters)],
    [
      z.url({ ...filters, abort: true }).min(50),
      reference.url({ ...filters, abort: true }).min(50),
    ],
    [
      z
        .string()
        .url({ ...filters, abort: true })
        .min(50),
      reference
        .string()
        .url({ ...filters, abort: true })
        .min(50),
    ],
    [z.url({ normalize: true }).max(20), reference.url({ normalize: true }).max(20)],
    [
      z.string().url({ normalize: true }).max(20),
      reference.string().url({ normalize: true }).max(20),
    ],
  ] as const)('matches URL results and nested issues #%#', async (schema, ref) => {
    const actual = z.object({ issuerUrl: schema.nullable().optional() });
    const expected = reference.object({ issuerUrl: ref.nullable().optional() });
    for (const issuerUrl of [
      '  https://EXAMPLE.com/path/  ',
      ' https://exa\nmple.\tcom\r ',
      'ftp://example.com',
      'http://example.org',
      'https:example.com',
      'invalid',
      'https://example.com',
    ]) {
      const input = { issuerUrl };
      const baseline = expected.safeParse(input);
      for (const result of [actual.safeParse(input), await actual.safeParseAsync(input)]) {
        expect(result.data).toEqual(baseline.data);
        expect(result.error?.issues).toEqual(baseline.error?.issues);
      }
    }
  });
  it('applies bounds to the URL returned at that point in the chain', () => {
    const input = '  https://example.com  ';
    for (const schema of [z.string().url().max(19), z.url().max(19)]) {
      expect(schema.validate(input)).toBe(true);
      expect(schema.parse(input)).toBe(input.trim());
    }
    expect(z.string().max(19).url().safeParse(input).success).toBe(false);
  });
  it('emits URI format and chained length bounds', () => {
    expect(z.toJSONSchema(z.url().max(2048))).toEqual(
      reference.toJSONSchema(reference.url().max(2048))
    );
    expect(z.toJSONSchema(z.email().min(4).max(255))).toEqual(
      reference.toJSONSchema(reference.email().min(4).max(255))
    );
  });
});

describe('refinement after a string format failure', () => {
  const validRepo = (value: string) => /^(?:https?|ssh):\/\//i.test(value);
  const params = { message: 'repoUrl must be an http(s) or ssh URL' };
  it.each(['', 'not a url', '/relative', 'ftp://example.com', ' https://example.com ', null])(
    'keeps repository URL issues for %j',
    async (input) => {
      const schema = z.url().refine(validRepo, params);
      const ref = reference.url().refine(validRepo, params);
      const expected = ref.safeParse(input);
      for (const result of [schema.safeParse(input), await schema.safeParseAsync(input)]) {
        expect(result.data).toEqual(expected.data);
        expect(result.error?.issues).toEqual(expected.error?.issues);
      }
    }
  );
  it('passes cleaned values to subsequent format and object refinements', () => {
    const value = '  http://example.com  ';
    const filter = { protocol: /^https$/ };
    const check = (s: string) => s === 'http://example.com';
    expect(z.url(filter).refine(check).safeParse(value).error?.issues).toEqual(
      reference.url(filter).refine(check).safeParse(value).error?.issues
    );
    const input = { email: '  invalid  ' };
    const failed = ({ email }: { email: string }) => email !== 'invalid';
    expect(
      z.object({ email: z.email().trim() }).refine(failed).safeParse(input).error?.issues
    ).toEqual(
      reference.object({ email: reference.email().trim() }).refine(failed).safeParse(input).error
        ?.issues
    );
  });
  it('respects fatal formats', () => {
    const schema = z.url({ abort: true }).refine(validRepo, params);
    expect(schema.safeParse('').error?.issues).toEqual(
      reference.url({ abort: true }).refine(validRepo, params).safeParse('').error?.issues
    );
  });
});

describe('Zod 4.6.7 invalid inputs', () => {
  const fields = z.object({
    a: z.string(),
    b: z.boolean(),
    c: z.number(),
    d: z.literal('idle'),
    e: z.any(),
    f: z.undefined(),
    g: z.number().int(),
  });
  const original = reference.object({
    a: reference.string(),
    b: reference.boolean(),
    c: reference.number(),
    d: reference.literal('idle'),
    e: reference.any(),
    f: reference.undefined(),
    g: reference.number().int(),
  });
  const check = (value: string) => !value.includes('@');
  it.each([
    [fields, original, { g: 2.5 }],
    [z.number().int(), reference.number().int(), 1.1],
    [z.coerce.number(), reference.coerce.number(), 'oops'],
    [z.coerce.number(), reference.coerce.number(), Symbol('x')],
    [z.array(z.string()).min(2), reference.array(reference.string()).min(2), '\u{1F600}'],
    [z.array(z.string()).max(2), reference.array(reference.string()).max(2), 'abc'],
    [z.array(z.string()).length(2), reference.array(reference.string()).length(2), { length: 1 }],
    [z.array(z.string()).min(3, 'short'), reference.array(reference.string()).min(3, 'short'), 'a'],
    [
      z.array(z.string()).min(3, { error: () => 'short' }),
      reference.array(reference.string()).min(3, { error: () => 'short' }),
      'a',
    ],
    [z.string().min(2), reference.string().min(2), []],
    [z.string().max(1), reference.string().max(1), ['a', 'b']],
    [z.string().length(2), reference.string().length(2), []],
    [z.string().min(2), reference.string().min(2), null],
    [z.string().min(2), reference.string().min(2), [1, 2]],
    [z.ipv4(), reference.ipv4(), 'bad'],
    [z.ipv6(), reference.ipv6(), 'bad'],
    [
      z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('a') }),
        z.object({ kind: z.literal('b') }),
      ]),
      reference.discriminatedUnion('kind', [
        reference.object({ kind: reference.literal('a') }),
        reference.object({ kind: reference.literal('b') }),
      ]),
      {},
    ],
    [
      z.string().trim().pipe(z.url()).refine(check),
      reference.string().trim().pipe(reference.url()).refine(check),
      '  test@example.com  ',
    ],
    [
      z.string().min(32).pipe(z.url()).refine(check),
      reference.string().min(32).pipe(reference.url()).refine(check),
      'test@example.com',
    ],
    [
      z
        .string()
        .pipe(z.coerce.number())
        .refine(() => false),
      reference
        .string()
        .pipe(reference.coerce.number())
        .refine(() => false),
      'bad',
    ],
  ] as const)('compares entire issues, sync and async #%#', async (schema, ref, input) => {
    const issues = ref.safeParse(input).error?.issues;
    expect(schema.safeParse(input).error?.issues).toEqual(issues);
    expect((await schema.safeParseAsync(input)).error?.issues).toEqual(issues);
  });
});

it('runs array refinements on parsed items after a lower bound and propagates user exceptions', async () => {
  const check = (items: string[]) => items[0]!.startsWith('/');
  const schema = z.array(z.string().trim()).min(2).refine(check);
  const ref = reference.array(reference.string().trim()).min(2).refine(check);
  for (const input of [[' /x '], ['x'], [1]]) {
    expect(schema.safeParse(input).error?.issues).toEqual(ref.safeParse(input).error?.issues);
    expect((await schema.safeParseAsync(input)).error?.issues).toEqual(
      (await ref.safeParseAsync(input)).error?.issues
    );
  }
  for (const s of [schema, ref]) {
    expect(() => s.safeParse([])).toThrow(TypeError);
    await expect(s.safeParseAsync([])).rejects.toThrow(TypeError);
  }
});

it('preserves array bounds when encoding', async () => {
  const actual = z.array(z.string()).min(2).max(3);
  const expected = reference.array(reference.string()).min(2).max(3);
  for (const value of [[], ['a', 'b', 'c', 'd']]) {
    const issues = expected.safeEncode(value).error?.issues;
    expect(actual.safeEncode(value).error?.issues).toEqual(issues);
    expect((await actual.safeEncodeAsync(value)).error?.issues).toEqual(issues);
  }
});

it('matches nullable components, competing bounds and URL pattern precedence', () => {
  const shape = z.object({
    a: z.number().int().positive().nullable().default(null),
    b: z.number().int().negative(),
    c: z.number().gt(1).min(2),
    d: z.number().lt(3).max(2),
    e: z
      .string()
      .url()
      .regex(/^https:/),
    f: z
      .string()
      .regex(/^https:/)
      .url(),
    g: z.array(z.string()).nullish(),
  });
  const ref = reference.object({
    a: reference.number().int().positive().nullable().default(null),
    b: reference.number().int().negative(),
    c: reference.number().gt(1).min(2),
    d: reference.number().lt(3).max(2),
    e: reference
      .string()
      .url()
      .regex(/^https:/),
    f: reference
      .string()
      .regex(/^https:/)
      .url(),
    g: reference.array(reference.string()).nullish(),
  });
  for (const io of ['input', 'output'] as const)
    expect(z.toJSONSchema(shape, { io })).toEqual(reference.toJSONSchema(ref, { io }));
});

it('omits output defaults only for transformed input subtrees', () => {
  const actual = z.object({
    base: z
      .string()
      .transform((s) => s.trim())
      .default('url'),
    label: z.string().default('untitled'),
  });
  const ref = reference.object({
    base: reference
      .string()
      .transform((s) => s.trim())
      .default('url'),
    label: reference.string().default('untitled'),
  });
  for (const io of ['input', 'output'] as const) {
    const options = { io, unrepresentable: 'any' as const };
    expect(z.toJSONSchema(actual, options)).toEqual(reference.toJSONSchema(ref, options));
  }
});
