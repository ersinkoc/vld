/**
 * Regression tests for audit round 11 (findings F267-F269, errors from user
 * callbacks): a sync parse never leaves an async callback's rejection
 * unhandled, a refinement that throws after a non-fatal issue reaches the
 * caller, and the plugin kernel no longer drops plugin errors.
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { v, createVldKernel, getVldKernel, resetVldKernel } from '../src';

const rejects = async (): Promise<never> => {
  throw new Error('user async boom');
};

/**
 * Node decides a rejection is unhandled once the microtask queue drains; two
 * setImmediate turns are past that point (event-loop order, not a timer race).
 */
const drain = (): Promise<void> =>
  new Promise((resolve) => setImmediate(() => setImmediate(resolve)));

async function unhandledDuring(run: () => unknown): Promise<unknown[]> {
  const seen: unknown[] = [];
  const onUnhandled = (reason: unknown): void => {
    seen.push(reason);
  };
  process.on('unhandledRejection', onUnhandled);
  try {
    try {
      run();
    } catch {
      // the sync "Use parseAsync ..." error is the expected outcome
    }
    await drain();
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
  return seen;
}

describe('F267: a sync parse settles the async callback promise it abandons', () => {
  const V = v as any;
  const cases: [string, () => unknown][] = [
    ['refine.safeParse', () => V.string().refine(rejects).safeParse('abcdef')],
    ['refine.parse', () => V.string().refine(rejects).parse('abcdef')],
    ['refine after a non-fatal issue', () => V.string().min(5).refine(rejects).safeParse('ab')],
    ['refine.encode', () => V.string().refine(rejects).encode('abcdef')],
    ['superRefine.parse', () => V.string().superRefine(rejects).parse('abcdef')],
    ['superRefine.safeParse', () => V.string().superRefine(rejects).safeParse('abcdef')],
    ['superRefine.encode', () => V.string().superRefine(rejects).encode('abcdef')],
    [
      'superRefine after a non-fatal issue',
      () => V.string().min(5).superRefine(rejects).safeParse('ab'),
    ],
    ['transform.safeParse', () => V.string().transform(rejects).safeParse('abcdef')],
    [
      'with(check)',
      () =>
        V.string()
          .with(() => rejects())
          .safeParse('x'),
    ],
    ['preprocess.safeParse', () => V.preprocess(rejects, V.string()).safeParse('x')],
    ['preprocess.parse', () => V.preprocess(rejects, V.string()).parse('x')],
    ['v.transform', () => V.transform(rejects).safeParse('x')],
    ['v.refine', () => V.refine(rejects).safeParse('x')],
    ['refineV2', () => V.refineV2(V.string(), rejects).safeParse('x')],
    ['transformV2', () => V.transformV2(V.string(), rejects).safeParse('x')],
  ];

  it.each(cases)('%s', async (_name, run) => {
    expect(await unhandledDuring(run)).toEqual([]);
  });

  it('still reports the sync misuse to the caller', () => {
    const result = v
      .string()
      .refine(async () => true)
      .safeParse('x');
    expect(result.success).toBe(false);
    expect(() =>
      v
        .string()
        .transform(async (s) => s)
        .parse('x')
    ).toThrow('Use parseAsync for async transforms');
  });

  it('leaves a preprocessed promise the schema accepts to the caller', async () => {
    const pending = Promise.resolve('kept');
    const result = v.preprocess(() => pending, v.any()).safeParse('x');
    expect(result.success && result.data).toBe(pending);
    expect(v.preprocess(() => pending, v.any()).parse('x')).toBe(pending);
  });
});

describe('F268: a refinement that throws after a non-fatal issue reaches the caller', () => {
  const boom = (): never => {
    throw new Error('user boom');
  };

  it('refine: parse throws it, safeParse reports it, as on the success path', async () => {
    const schema = v.string().min(5).refine(boom);
    expect(() => schema.parse('ab')).toThrow('user boom');
    const sync = schema.safeParse('ab');
    expect(!sync.success && sync.error.issues.map((i) => i.message)).toEqual(['user boom']);
    await expect(schema.parseAsync('ab')).rejects.toThrow('user boom');
    const async = await v
      .string()
      .min(5)
      .refine(async () => boom())
      .safeParseAsync('ab');
    expect(!async.success && async.error.issues.map((i) => i.message)).toEqual(['user boom']);
  });

  it('superRefine: parse and parseAsync throw it', async () => {
    const schema = v.string().min(5).superRefine(boom);
    expect(() => schema.parse('ab')).toThrow('user boom');
    expect(() => schema.safeParse('ab')).toThrow('user boom');
    await expect(
      v
        .string()
        .min(5)
        .superRefine(async () => boom())
        .parseAsync('ab')
    ).rejects.toThrow('user boom');
  });

  it('a refinement that does not throw keeps the non-fatal issue (control)', () => {
    const result = v
      .string()
      .min(5)
      .refine(() => true)
      .safeParse('ab');
    expect(!result.success && result.error.issues.map((i) => i.code)).toEqual(['too_small']);
  });
});

describe('F269: the plugin kernel does not drop plugin errors', () => {
  const ctx = () => ({ path: [], abort: () => {} });
  const schema = { parse: (x: unknown) => x } as any;
  const failing = (message: string) => () => {
    throw new Error(message);
  };

  afterEach(async () => {
    vi.restoreAllMocks();
    await resetVldKernel().catch(() => undefined);
  });

  it('remove() rethrows a sync uninstall error after removing the plugin', () => {
    const kernel = createVldKernel();
    kernel.use({
      name: 'p',
      version: '1',
      validators: { x: () => schema },
      uninstall: failing('uninstall boom'),
    });
    expect(() => kernel.remove('p')).toThrow('uninstall boom');
    expect(kernel.hasPlugin('p')).toBe(false);
    expect(kernel.getValidator('x')).toBeUndefined();
  });

  it('dispose() finishes cleanup, then rejects with the first uninstall error', async () => {
    const kernel = createVldKernel();
    kernel.use({ name: 'a', version: '1', uninstall: failing('a boom') });
    kernel.use({ name: 'b', version: '1', uninstall: failing('b boom') });
    await expect(kernel.dispose()).rejects.toThrow('b boom');
    expect(kernel.getPlugins()).toEqual([]);
  });

  it('executeOnError / executeOnSuccess throw with the default strategy', () => {
    const kernel = createVldKernel();
    kernel.use({ name: 'p', version: '1', onSuccess: failing('success boom') });
    kernel.use({ name: 'q', version: '1', onError: failing('error boom') });
    expect(() => kernel.executeOnSuccess(1, schema, ctx())).toThrow('success boom');
    expect(() => kernel.executeOnError({ issues: [] } as any, schema, ctx())).toThrow('error boom');
  });

  it('an async install rejection nobody can await goes to console.error', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    createVldKernel().use({ name: 'p', version: '1', install: rejects });
    await drain();
    expect(spy).toHaveBeenCalledWith(
      '[vld] Error installing plugin "p":',
      expect.objectContaining({ message: 'user async boom' })
    );
  });

  it("errorStrategy 'isolate' continues and logs; 'silent' stays silent unless debug", () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const plugin = { name: 'p', version: '1', onBeforeParse: failing('hook boom') };

    expect(
      createVldKernel({ errorStrategy: 'isolate' }).use(plugin).executeBeforeParse(1, schema, ctx())
    ).toBe(1);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(
      '[vld] Error in onBeforeParse hook of "p":',
      expect.objectContaining({ message: 'hook boom' })
    );

    spy.mockClear();
    createVldKernel({ errorStrategy: 'silent' }).use(plugin).executeBeforeParse(1, schema, ctx());
    expect(spy).not.toHaveBeenCalled();

    createVldKernel({ errorStrategy: 'silent', debug: true })
      .use(plugin)
      .executeBeforeParse(1, schema, ctx());
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('resetVldKernel() drops the global kernel even when dispose() rejects', async () => {
    const kernel = getVldKernel();
    kernel.use({ name: 'p', version: '1', uninstall: failing('uninstall boom') });
    await expect(resetVldKernel()).rejects.toThrow('uninstall boom');
    expect(getVldKernel()).not.toBe(kernel);
  });
});
