import { z } from '../src';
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
