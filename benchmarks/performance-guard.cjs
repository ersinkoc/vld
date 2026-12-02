/**
 * Fast performance regression guard for CI and local release checks.
 *
 * This script intentionally checks a focused set of hot paths instead of the
 * full benchmark matrix. It fails when VLD loses to Zod on any guarded case or
 * when the average guarded ratio drops below the configured threshold.
 */

const { v } = require('@oxog/vld');
const z = require('zod');

const samples = Number(process.env.VLD_PERF_GUARD_SAMPLES || 5);
const warmupIterations = Number(process.env.VLD_PERF_GUARD_WARMUP || 20000);
const minCaseRatio = Number(process.env.VLD_PERF_GUARD_MIN_CASE_RATIO || 1.2);
const minAverageRatio = Number(process.env.VLD_PERF_GUARD_MIN_AVERAGE_RATIO || 3);

function run(fn, iterations) {
  const start = process.hrtime.bigint();
  for (let i = 0; i < iterations; i++) {
    fn();
  }
  const elapsedMs = Number(process.hrtime.bigint() - start) / 1000000;
  return (iterations / elapsedMs) * 1000;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

function measure(fn, iterations) {
  run(fn, Math.min(warmupIterations, iterations));
  const values = [];
  for (let i = 0; i < samples; i++) {
    values.push(run(fn, iterations));
  }
  return median(values);
}

/**
 * Measure two functions with interleaved samples so both sides see the same
 * thermal / turbo profile. Measuring one side to completion first hands the
 * second side a warmed-up CPU and makes the ratio flap between runs.
 */
function measureInterleaved(fnA, fnB, iterations, sampleCount = samples) {
  const iters = Math.min(warmupIterations, iterations);
  run(fnA, iters);
  run(fnB, iters);
  const a = [];
  const b = [];
  for (let i = 0; i < sampleCount; i++) {
    a.push(run(fnA, iterations));
    b.push(run(fnB, iterations));
  }
  return [median(a), median(b)];
}

function formatOps(ops) {
  if (ops >= 1000000) return `${(ops / 1000000).toFixed(1)}M`;
  if (ops >= 1000) return `${(ops / 1000).toFixed(1)}K`;
  return ops.toFixed(0);
}

function guardedCase(name, iterations, vldFn, zodFn) {
  let [vldOps, zodOps] = measureInterleaved(vldFn, zodFn, iterations);
  let ratio = vldOps / zodOps;

  // A shared CI runner can dip one marginal case below the floor for a
  // single noisy sample set. Re-measure a failing case once with 3x
  // samples before failing the gate; the retry result is what is
  // reported and judged.
  if (ratio < minCaseRatio) {
    const [vldRetry, zodRetry] = measureInterleaved(vldFn, zodFn, iterations, samples * 3);
    console.log(
      `     retry (3x samples) ${name}: first pass ${ratio.toFixed(2)}x, ` +
        `retry ${(vldRetry / zodRetry).toFixed(2)}x`
    );
    vldOps = vldRetry;
    zodOps = zodRetry;
    ratio = vldRetry / zodRetry;
  }
  const passed = ratio >= minCaseRatio;

  console.log(
    `${passed ? 'PASS' : 'FAIL'} ${name}: ` +
      `VLD ${formatOps(vldOps)} ops/sec, ` +
      `Zod ${formatOps(zodOps)} ops/sec, ` +
      `${ratio.toFixed(2)}x`
  );

  return { name, ratio, passed };
}

const vldString = v.string();
const zodString = z.string();
const vldNumber = v.number().positive().int();
const zodNumber = z.number().positive().int();
const vldArray = v.array(v.number());
const zodArray = z.array(z.number());
const testArray = [1, 2, 3, 4, 5];
const vldObject = v.object({ name: v.string(), age: v.number() });
const zodObject = z.object({ name: z.string(), age: z.number() });
const testObject = { name: 'Ada', age: 36 };
const vldUnion = v.union(v.string(), v.number());
const zodUnion = z.union([z.string(), z.number()]);
const vldOptional = v.string().optional();
const zodOptional = z.string().optional();
// Shapes where the generated object parser does the work: plain mixed
// primitives, optional-heavy configs and default-heavy configs.
const vldMixed = v.object({
  a: v.string(),
  b: v.number(),
  c: v.boolean(),
  d: v.number(),
  e: v.string(),
  f: v.number(),
});
const zodMixed = z.object({
  a: z.string(),
  b: z.number(),
  c: z.boolean(),
  d: z.number(),
  e: z.string(),
  f: z.number(),
});
const mixedValue = { a: 'x', b: 1, c: true, d: 2, e: 'y', f: 3 };
const vldOptionalHeavy = v.object({
  a: v.string().optional(),
  b: v.number().optional(),
  c: v.string().optional(),
});
const zodOptionalHeavy = z.object({
  a: z.string().optional(),
  b: z.number().optional(),
  c: z.string().optional(),
});
const vldConfig = v.object({
  host: v.string().default('localhost'),
  port: v.number().int().min(1).max(65535).default(8080),
  debug: v.boolean().optional(),
  retries: v.number().int().min(0).optional(),
  ca: v.string().optional(),
  timeout: v.number().optional(),
});
const zodConfig = z.object({
  host: z.string().default('localhost'),
  port: z.number().int().min(1).max(65535).default(8080),
  debug: z.boolean().optional(),
  retries: z.number().int().min(0).optional(),
  ca: z.string().optional(),
  timeout: z.number().optional(),
});
const configValue = { host: 'example.com', port: 443 };
const vldNullish = v.boolean().nullish();
const zodNullish = z.boolean().nullish();
const vldDiscUnion = v.discriminatedUnion(
  'type',
  v.object({ type: v.literal('user'), name: v.string(), age: v.number() }),
  v.object({ type: v.literal('product'), title: v.string(), price: v.number() })
);
const zodDiscUnion = z.discriminatedUnion('type', [
  z.object({ type: z.literal('user'), name: z.string(), age: z.number() }),
  z.object({ type: z.literal('product'), title: z.string(), price: z.number() }),
]);
const discValue = { type: 'product', title: 'Laptop', price: 999 };

console.log('VLD performance guard');
console.log(
  `Samples: ${samples}; min case ratio: ${minCaseRatio}x; min average ratio: ${minAverageRatio}x`
);

const results = [
  guardedCase(
    'simple string parse',
    200000,
    () => vldString.parse('hello'),
    () => zodString.parse('hello')
  ),
  guardedCase(
    'number positive int parse',
    200000,
    () => vldNumber.parse(42),
    () => zodNumber.parse(42)
  ),
  guardedCase(
    'array number parse',
    100000,
    () => vldArray.parse(testArray),
    () => zodArray.parse(testArray)
  ),
  guardedCase(
    'simple object parse',
    100000,
    () => vldObject.parse(testObject),
    () => zodObject.parse(testObject)
  ),
  guardedCase(
    'union string and number parse',
    100000,
    () => {
      vldUnion.parse('ok');
      vldUnion.parse(42);
    },
    () => {
      zodUnion.parse('ok');
      zodUnion.parse(42);
    }
  ),
  guardedCase(
    'optional parse',
    100000,
    () => {
      vldOptional.parse('ok');
      vldOptional.parse(undefined);
    },
    () => {
      zodOptional.parse('ok');
      zodOptional.parse(undefined);
    }
  ),
  guardedCase(
    'nullish parse',
    100000,
    () => {
      vldNullish.parse(true);
      vldNullish.parse(undefined);
      vldNullish.parse(null);
    },
    () => {
      zodNullish.parse(true);
      zodNullish.parse(undefined);
      zodNullish.parse(null);
    }
  ),
  guardedCase(
    'discriminated union parse',
    50000,
    () => vldDiscUnion.parse(discValue),
    () => zodDiscUnion.parse(discValue)
  ),
  guardedCase(
    'mixed primitive object parse',
    100000,
    () => vldMixed.parse(mixedValue),
    () => zodMixed.parse(mixedValue)
  ),
  guardedCase(
    'optional-heavy object parse',
    100000,
    () => vldOptionalHeavy.parse({}),
    () => zodOptionalHeavy.parse({})
  ),
  guardedCase(
    'config object with defaults parse',
    100000,
    () => vldConfig.parse(configValue),
    () => zodConfig.parse(configValue)
  ),
];

const averageRatio = results.reduce((sum, result) => sum + result.ratio, 0) / results.length;
const failedCases = results.filter((result) => !result.passed);

console.log(`Average guarded ratio: ${averageRatio.toFixed(2)}x`);

if (failedCases.length > 0 || averageRatio < minAverageRatio) {
  if (failedCases.length > 0) {
    console.error(
      `Performance guard failed cases: ${failedCases.map((result) => result.name).join(', ')}`
    );
  }
  if (averageRatio < minAverageRatio) {
    console.error(`Average ratio ${averageRatio.toFixed(2)}x is below ${minAverageRatio}x`);
  }
  process.exitCode = 1;
}
