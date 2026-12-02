# VLD Performance Guide (v3.3.3)

Comprehensive guide to understanding and optimizing VLD's performance in your applications. As of 3.4.0 against Zod 4.6.7 the honest head-to-head is 3.31x geomean (10/10 wins, semantic-checked; per-scenario median of five full runs (`npm run benchmark:dropin-median`) on 2026-12-01, Node 24.15.0 / Linux x64; the individual runs spanned 3.06x-3.35x); the 3.03x figure below is the historical v3.0.5 measurement against Zod 4.6.4. On top of that, Zod 4.6's `.validate()` boolean API is covered by a dedicated head-to-head where VLD wins all 6 scenarios — a per-scenario median of five full runs on 2026-12-01, from 1.5x (IBAN checksum) to 31x (config object). V2 method-memoization is opt-in via `vV2` or the `v.*V2()` factories (`v.setV2Mode()` is deprecated and does not swap factories). Memory: the release memory guard measures 1.44x less total retained heap than Zod 4.6.7 (1.0x-3.3x per case, 2026-12-01); the 1.6-10x per-instance figures below are the historical v3.0.5 measurement.

These figures are not hand-edited: `npm run benchmark:dropin-median` runs the five-run median, writes `benchmarks/dropin-median.json`, and then applies the numbers to `README.md`, `docs/` and the website with `benchmarks/sync-dropin-figures.cjs`. Re-run that command after a measurement, and `node benchmarks/sync-dropin-figures.cjs --check` fails if any published value drifts from the JSON.

## Table of Contents

- [Performance Overview](#performance-overview)
- [V2 vs V1 vs Zod 4.6 — Headline Numbers](#v2-vs-v1-vs-zod-46--headline-numbers)
- [`.validate()` vs Zod 4.6 `.validate()`](#validate-vs-zod-46-validate)
- [Benchmark Results](#benchmark-results)
- [V2 Method-Memoization Internals](#v2-method-memoization-internals)
- [Optimization Techniques](#optimization-techniques)
- [Real-World Patterns](#real-world-patterns)
- [Memory Management](#memory-management)
- [Bundle Size](#bundle-size)
- [Running Benchmarks](#running-benchmarks)

## Performance Overview

VLD 3.0 is built from the ground up with performance as a primary goal. The release gate compares VLD against npm's current `latest` Zod (4.6.7) across runtime throughput, startup behavior, retained heap, packaging, installability, type declarations, and real app drop-in behavior.

### Key Performance Features

- **V2 Method-Memoization**: Single-def + check classes, no per-chain array growth
- **Zero Dependencies**: No external packages means smaller bundle and faster startup
- **Optimized Algorithms**: Hand-tuned for V8's JIT compiler
- **Immutable Validators**: Prevents memory leaks and improves caching
- **Minimal Allocations**: Reduces garbage collection pressure
- **Fast-Path Optimizations**: Common cases are optimized for speed
- **Lazy Stack Capture**: `VLD_CAPTURE_STACK=true` opt-in for debug stack traces
- **Release Guards**: `npm run release:check` blocks releases that fall below runtime, startup, memory, docs, exports, package, install, type, security, Zod parity, and drop-in app thresholds

## V2 vs V1 vs Zod 4.6 — Headline Numbers

The runtime and memory tables in this section are the **historical v3.0.5 baseline**, measured against Zod 4.6.4 / 4.5. The current 3.4.0 re-measurement against Zod 4.6.7 (3.31x geomean, 10/10 wins, per-scenario median of five drop-in runs on 2026-12-01 via `npm run benchmark:dropin-median`) is in [Release-Gated Snapshot](#release-gated-snapshot); the adjacent `.validate()` head-to-head is a per-scenario median of five full runs on 2026-12-01, faster in all 6 scenarios (1.5x-31x).

### Runtime — historical v3.0.5 baseline (1M `safeParse` operations, pre-built schemas, Zod 4.6.4)

| Schema | v.* (V1) | vV2 | Zod 4.6.4 | V2 vs Zod |
|---|---:|---:|---:|---:|
| `string().min(1).email()` | 33ms | **25ms** | 51ms | 2.0x faster |
| `number().int().positive().min(1)` | 13ms | **7ms** | 74ms | **10.3x faster** |
| `object({a:str, b:num})` | 21ms | **19ms** | 43ms | 2.3x faster |
| `array(string()).min(1).max(100)` | 25ms | **32ms** | 168ms | **5.2x faster** |
| `record(string())` | 93ms | **72ms** | 472ms | **6.5x faster** |
| `literal("active")` | 17ms | **14ms** | 40ms | **2.8x faster** |

*Historical v3.0.5 measurement against Zod 4.6.4: 1M `safeParse` operations, pre-built schemas, Node v24.13.0. Lower is better.*

### Memory — historical v3.0.5 baseline (N=100k, 3-pass GC, Zod 4.5)

| Schema | v.* (V1) | vV2 | Zod 4.5 | V2 vs Zod |
|---|---:|---:|---:|---:|
| `string().email()` | 704 B/instance | **400 B/instance** | 4210 B/instance | ~10x smaller |
| Realistic API 10 fields | 7354 B/instance | **4980 B/instance** | ~50 KB/instance | ~10x smaller |

*Historical v3.0.5 measurement against Zod 4.5: per-instance retained heap, lower is better.*

### Test Coverage

- **130 test suites, 3620/3620 tests pass** (statement 100% / branch 99.04% / function 100% / line 100%)
- **22/22 real-world Zod pattern test** (discriminated union, lazy, preprocess, pipe, brand, pick/omit, merge, extend, catch, default, transform, refine, etc.)
- **455+ differential sweep cases** against the installed Zod 4.6.7 match accept/reject and issue fields (default message text differs from Zod's; see `docs/ZOD_COMPATIBILITY.md`)

### `.validate()` vs Zod 4.6 `.validate()`

Zod 4.6 introduced `.validate()` — boolean validation without building result objects. VLD ships the same API with a lazily AOT-compiled fast path, and wins every scenario head-to-head (`npm run benchmark:validate`):

| Schema | Zod validate | VLD validate | VLD vs Zod |
|---|---:|---:|---:|
| `string().min(3).max(64).regex()` | 47.27ms | 17.66ms | **2.7x faster** |
| Wide object (12 string fields) | 310.72ms | 13.12ms | **23.7x faster** |
| Nested object (3 levels) | 233.86ms | 31.78ms | **7.4x faster** |
| Array of 50 objects | 2201.22ms | 77.87ms | **28.3x faster** |
| Config object (defaults/optionals) | 107.28ms | 3.45ms | **31.1x faster** |
| `z.iban()` checksum | 91.98ms | 63.32ms | **1.5x faster** |

*The table is the per-scenario median of five guarded runs of `npm run benchmark:validate` on 2026-12-01 against VLD 3.4.0 (500k ops, median of 15 runs each, 10k warmup, linux x64, Node 24.15.0); the website benchmark page reports the same medians. Across those five runs the config object spanned 23.3x-32.1x, the array of 50 objects 27.2x-29.5x and the wide object 23.0x-24.3x, so the docs quote the 31x per-scenario median rather than the single-run peak.*

## Benchmark Results

### Release-Gated Snapshot

| Guard | v3.3.1 Snapshot | Release Threshold |
|-------|------------------|-------------------|
| Runtime throughput (drop-in) | **3.31x faster than Zod 4.6.7** (10/10 wins, semantic-checked on 3.4.0; 3.03x vs 4.6.4) | Must stay faster |
| `.validate()` head-to-head | **Faster than `zod.validate()` on every scenario** (1.5x-31x, 2026-12-01) | Must stay faster |
| Memory (memory guard) | **1.44x less total retained heap than Zod 4.6.7** (1.0x-3.3x per case, 2026-12-01) | >= 1.4x total |
| Startup | **1.5x+ faster** | >= 1.10x |
| 3620 unit tests | **PASS** | No regressions |
| 22/22 real-world Zod test | **PASS** | All must pass |
| Bundle size | **98.9 KiB root / 81.1 KiB mini** `string()` probes (Zod 4.6.7 root: 182.8 KiB); real schemas bundle larger than Zod (see [Bundle Size](#bundle-size)) | Release-gated |

#### Guarded parse scenarios (`benchmark:guard:built`)

All 11 cases from `benchmarks/performance-guard.cjs`, VLD against the installed Zod 4.6.7. CI requires every case to stay faster (floor 1.2x) and the average ratio to stay at 3x or above. The table is generated from the guard by `npm run docs:guarded-table`, which also re-runs `sync-docs` for `website-new/public/docs`; it is byte-identical to the one in the README:

<!-- guarded-table:start -->
| Benchmark Case (guarded) | VLD Throughput | vs Zod 4.6.7 |
|----------------|----------------|------------------|
| Simple String | ~379M ops/sec | **2.2x faster** |
| Number / Positive Int | ~354M ops/sec | **10.0x faster** |
| Array of Numbers | ~108M ops/sec | **2.4x faster** |
| Simple Object | ~228M ops/sec | **4.2x faster** |
| Union (string \| number) | ~67M ops/sec | **3.4x faster** |
| Optional Parse | ~391M ops/sec | **5.9x faster** |
| Nullish Parse | ~386M ops/sec | **12.9x faster** |
| Discriminated Union | ~78M ops/sec | **1.9x faster** |
| Mixed Primitive Object | ~114M ops/sec | **3.7x faster** |
| Optional-Heavy Object | ~136M ops/sec | **3.1x faster** |
| Config Object (defaults) | ~46M ops/sec | **3.9x faster** |

*Generated by `npm run docs:guarded-table` from `benchmark:guard:built`, so it is not hand-edited: per-scenario median of 3 guard runs on 2026-11-18 against Zod 4.6.7, 5 in-process samples each. The ratios swing between runs on shared hardware (Number / Positive Int spanned 8.6x-10.0x, average 4.78x-5.07x), so re-run the script instead of editing the numbers.*
<!-- guarded-table:end -->

### Memory Usage vs Zod 4.5 — historical v3.0.5 baseline

| Metric | vV2 | v.* (V1) | Zod 4.5 | Improvement (V2) |
|--------|-----|----------|---------|------------------|
| `string().email()` per instance | 400 B | 704 B | 4210 B | **10x smaller** |
| Realistic API per instance | 4980 B | 7354 B | ~50 KB | **10x smaller** |
| Composite wins | 30-40% over V1 | baseline | 3-10x more | **30-40%** |

### Startup Performance — historical v3.0.5 baseline (Zod 4.5)

| Metric | Improvement |
|--------|-------------|
| Library Import | **1.32x faster than Zod 4.5** |
| Total Startup | **1.55x faster** |
| Warm Parse | **2.90x faster** |

*Historical v3.0.5 measurement against Zod 4.5. The 3.3.3 release gate still requires total startup at 1.10x+ versus Zod 4.6.7 and measures 1.5x+.*

## V2 Method-Memoization Internals

### How V2 works

Zod 4.5 introduced "method memoization" — the chain methods (`.min()`, `.email()`, etc.) return a *new* schema that contains a *copy* of the parent's checks array plus the new check. VLD's V2 pattern does the same but ships the optimization in every chain-heavy validator:

```typescript
// V1 (legacy)
class VldString extends VldBase {
  parse(value) {
    if (typeof value !== 'string') throw new VldError('invalid_type');
    for (const check of this._checks) {
      if (!check.fn(value)) throw new VldError(check.message);
    }
    return value;
  }
}

// V2 (method-memoization)
class VldStringV2 extends VldBase {
  parse(value) {
    if (typeof value !== 'string') {
      const issue = new VldIssue('invalid_type', this.__def.origin, value);
      throw new VldError([issue]);
    }
    // Check classes return Issue | null (no per-call payload allocation)
    for (const check of this.__def.checks) {
      const issue = check.run(value);
      if (issue) throw new VldError([issue]);
    }
    return value;
  }
}
```

### V2 hot path optimizations

1. **Check classes return `Issue | null`**: No per-call `{value, issues}` payload allocation
2. **`isSimple` precomputed in `__def`**: V2 hot path checks `def.isSimple` (boolean field) instead of `def.checks.length === 0 && def.transforms.length === 0` (two array length reads)
3. **Lazy stack capture**: `Error.captureStackTrace` skipped by default; set `VLD_CAPTURE_STACK=true` for debug stack traces
4. **No per-chain array growth**: V2's `__def` is a frozen object built once per chain

### V1 vs V2 design tradeoff

Composites (`VldObject`, `VldArray`, `VldUnion`) stay in V1 form because they have 10 unique internal arrays (no duplicated data to collapse) — a `VldObjectV2` wrapper would have 2+10=12 own properties, worse than legacy. Mixing V2 children under a V1 object is fully supported via the `isSimple` / `parseKnown*` fast-path integration.

## Optimization Techniques

### 1. Schema Reuse

**Do:** Create schemas once and reuse them

```javascript
// Good - Create once
const userSchema = vV2.object({
  name: vV2.string(),
  email: vV2.string().email()
});

function validateUser(data) {
  return userSchema.parse(data);
}
```

**Don't:** Create schemas in loops or functions

```javascript
// Bad - Creates new schema each time
function validateUser(data) {
  const schema = vV2.object({
    name: vV2.string(),
    email: vV2.string().email()
  });
  return schema.parse(data);
}
```

### 2. Use SafeParse for Error Handling

**Do:** Use `safeParse` to avoid exception overhead

```javascript
const result = schema.safeParse(data);
if (result.success) {
  process(result.data);
} else {
  handleError(result.error);
}
```

### 3. Use V2 for Hot Paths (v3.0 new)

```javascript
import { vV2 } from '@oxog/vld';

// part of the 3.31x drop-in geomean vs Zod 4.6.7
const hotPathSchema = vV2.string().min(1).email();
```

### 4. Switch a Module to V2 with One Import

```javascript
import { vV2 as v } from '@oxog/vld';

// Every factory vV2 covers now returns the V2 classes (vV2 is a subset of v:
// keep v for discriminatedUnion, lazy, preprocess, z.email(), ...)
const existing = v.object({ name: v.string(), email: v.string().email() });
```

`v.setV2Mode(true)` does not do this: it only sets the informational
`v.useV2` flag and is deprecated since 3.4.1.

### 5. Optimize Union Types

**Do:** Put most common types first

```javascript
const idSchema = v.union(
  v.string(),   // Most common
  v.number(),   // Less common
  v.bigint()    // Rare
);
```

### 6. Use Coercion Wisely

**Do:** Use coercion for predictable conversions

```javascript
const formSchema = vV2.object({
  age: vV2.coerce.number(),
  acceptTerms: v.coerce.boolean() // vV2.coerce has string() and number() only
});
```

## Real-World Patterns

### High-Performance API Validation (v3.0 — V2)

```javascript
import { vV2, toZodError } from '@oxog/vld';

const schemas = {
  user: vV2.object({
    id: vV2.string().uuid(),
    name: vV2.string().min(1).max(100),
    email: vV2.string().email()
  }),
  product: vV2.object({
    id: vV2.string().uuid(),
    name: vV2.string(),
    price: vV2.number().positive(),
    stock: vV2.number().nonnegative().int()
  })
};

function validateBody(schemaName) {
  const schema = schemas[schemaName];
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (result.success) {
      req.validatedBody = result.data;
      next();
    } else {
      res.status(400).json({ error: toZodError(result.error).flatten() });
    }
  };
}

app.post('/api/users', validateBody('user'), createUser);
app.post('/api/products', validateBody('product'), createProduct);
```

### Batch Validation (v3.0 — V2 children)

```javascript
import { vV2 } from '@oxog/vld';

function validateBatch(items, schema) {
  const results = { valid: [], invalid: [] };
  for (const item of items) {
    const result = schema.safeParse(item);
    if (result.success) {
      results.valid.push(result.data);
    } else {
      results.invalid.push({ item, error: result.error });
    }
  }
  return results;
}

const userSchema = vV2.object({
  name: vV2.string(),
  email: vV2.string().email()
});

const results = validateBatch(userDataArray, userSchema);
```

## Memory Management

### V2 memory layout

V2 validators use a single frozen `__def` object that holds all checks, transforms, and a precomputed `isSimple` boolean. This eliminates per-chain array growth and lets V8 inline the parse hot path.

```typescript
const email = vV2.string().min(1).email();
// email.__def = {
//   origin: 'string',
//   checks: [
//     { kind: 'min', run: fn },  // returns Issue | null
//     { kind: 'email', run: fn }
//   ],
//   transforms: [],
//   isSimple: false,  // precomputed
//   ...
// }
// __def is frozen — no per-chain allocation
```

### Avoiding Memory Leaks

```javascript
// Good - Immutable validators prevent leaks
const baseSchema = vV2.string();
const emailSchema = baseSchema.email(); // Creates new instance
// baseSchema is unchanged and can be GC'd if not referenced
```

### Large Dataset Validation

```javascript
async function validateLargeDataset(filepath, schema, chunkSize = 1000) {
  const results = [];
  const chunks = [];
  for await (const item of readFileStream(filepath)) {
    chunks.push(item);
    if (chunks.length >= chunkSize) {
      const validated = chunks
        .map(item => schema.safeParse(item))
        .filter(r => r.success)
        .map(r => r.data);
      results.push(...validated);
      chunks.length = 0;
    }
  }
  if (chunks.length > 0) {
    const validated = chunks
      .map(item => schema.safeParse(item))
      .filter(r => r.success)
      .map(r => r.data);
    results.push(...validated);
  }
  return results;
}
```

## Bundle Size

VLD has zero runtime dependencies, but it does not produce smaller bundles than Zod 4.6.7 for real schemas. Measured on 3.4.0 with esbuild 0.28.2 (bundle + minify, ESM, platform browser) for `object({ a: string().email(), b: number().int() })`: **140.7 KiB (33.6 KiB gzip) with VLD vs 87.8 KiB (25.6 KiB gzip) with Zod** through named imports, and **747.4 KiB vs 443.3 KiB** through `import { z }` (the website benchmark page has the same figures). The release-gated probes below track VLD's own size from release to release:

| Probe | Size | Dependencies |
|---------|----------|--------------|
| VLD root string probe (`verify:bundle`, rollup) | 98.9 KiB | 0 |
| VLD mini string probe (`verify:bundle`, rollup) | 81.1 KiB | 0 |
| VLD root `NEVER` probe (`verify:treeshake`, rollup) | 77.0 KiB | 0 |
| VLD realistic schema (`verify:treeshake`, rollup) | 147.0 KiB | 0 |
| VLD root `NEVER` probe (`verify:treeshake`, esbuild) | 74.0 KiB | 0 |
| VLD realistic schema (`verify:treeshake`, esbuild) | 142.2 KiB | 0 |
| Zod 4.6.7 root string probe (`verify:bundle`, rollup) | 182.8 KiB | 0 |
| Yup (library's own published build, reference only) | 145 KB | 15 deps |
| Joi (library's own published build, reference only) | 218 KB | 12 deps |

*Same tree-shaken `string().min(2)` probe for the VLD/Zod string-probe rows, re-measured on 3.4.1 (2026-12-01, Node 24.15.0) and enforced by `npm run verify:bundle` / `npm run verify:treeshake`; rollup mirrors Vite production builds and keeps a `v.core` getter object it cannot prove unused, esbuild drops it. The Yup/Joi rows are 3.0-era reference sizes from those libraries' own builds and are not re-measured here.*

The release gate checks bundle output and package size on every release. The 3.3.1 package check packs a 501.5 KiB tarball with 2,163.3 KiB unpacked across 473 files (historical: the v3.0.0 check produced 295 KiB / 1,674 KiB / 299 files).

### Tree Shaking

VLD is fully tree-shakeable. Import only what you need:

```javascript
import { string, number, object } from '@oxog/vld/validators';
// Only these validators are included in bundle
const schema = object({
  name: string(),
  age: number()
});
```

### V2 Tree Shaking

V2 validators are exported from `@oxog/vld` as opt-in. Bundlers tree-shake unused V2 classes automatically:

```javascript
// Only VldStringV2 is included if you only use vV2.string()
import { vV2 } from '@oxog/vld';
const schema = vV2.string().email();
```

## Running Benchmarks

### Quick Benchmark

```bash
npm run benchmark
```

### V2 vs V1 vs Zod (v3.0 new)

```bash
npm run benchmark:full
# Runs benchmarks/performance.cjs — full suite including V2 scenarios (baseline: installed zod)
```

### Memory Benchmark

```bash
npm run benchmark:memory
```

### Startup Benchmark

```bash
npm run benchmark:startup
```

### Release Gate

```bash
npm run release:check
```

This runs linting, TypeScript checks, the full test suite, build, ASCII/docs/export/bundle/type/package/install/security verification, Zod parity checks against the installed npm-latest Zod (4.6.7), real app drop-in verification, and runtime/startup/memory performance guards.

## Performance Tips Summary (v3.0)

1. **Reuse schemas** — Create once, use many times
2. **Use safeParse** — Avoid exception overhead
3. **Use vV2 for hot paths** — part of the 3.31x drop-in geomean vs Zod 4.6.7
4. **Switch a module with `import { vV2 as v }`** - one-line V2 swap for modules that only use vV2's factories (`v.setV2Mode()` is deprecated and swaps nothing)
5. **Optimize unions** — Most common types first
6. **Flatten structures** — Avoid deep nesting
7. **Coerce wisely** — Only when input types vary
8. **Batch operations** — Process multiple items efficiently
9. **Monitor memory** — Use chunks for large datasets
10. **Tree shake** — Import only needed validators (V2 is opt-in)

---

VLD 3.0 is built for speed. Follow these guidelines to get maximum performance from your validation layer! ⚡
