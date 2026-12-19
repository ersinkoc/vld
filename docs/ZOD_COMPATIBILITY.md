# Zod compatibility policy

Last audited: 2026-11-18 against Zod 4.6.7 (`latest` on npm); **259/259 public Zod exports covered**, and the behavioral differential sweeps (string formats, container semantics, coercion edges, JSON Schema emission, error issue structure) pass. They compare accept/reject results and issue fields, not message text: the default English messages differ from Zod's (see [Known differences](#known-differences)). Re-checked for 3.4.1 on 2026-12-01: 132 test suites / 3693 tests pass.

VLD 3.3.3 is a **drop-in replacement for Zod 4.6** (and remains a drop-in for 4.5). The release gate checks the exact npm `latest` version, all public package subpaths, root, subpath, and nested namespace exports, a compiled drop-in application, and a behavior suite covering the latest upstream fixes. A scheduled canary lane installs npm's current `canary` tag without changing the lockfile so upcoming surface changes are visible before they become stable.

## v3.0.5 highlights — Zod 4.6 parity

- **`.validate()` / `.validateAsync()` on every schema**: boolean validation with no result objects, short-circuiting on the first failed check. Three-tier fast path: explicitly compiled validator -> lazily AOT-compiled (memoized on first call, CSP-safe) -> bound runtime parser. Faster than `zod.validate()` in all 6 head-to-head scenarios, from 1.5x (IBAN checksum) to 31x (config object), per-scenario median of five runs on 2026-12-01 (`npm run benchmark:validate`).
- **`z.iban()`**: electronic IBAN with the ISO 7064 MOD 97-10 checksum (no BigInt), byte-compatible accept/reject set with Zod 4.6.
- **`z.instanceof(Cls).properties(shape)`**: validates class-instance fields in place; the prototype survives parsing.
- **`z.withParser(schema, parser)`**: install an externally generated parser (`INVALID` hands back to the runtime) - the CSP-friendly escape hatch.
- **`fromJSONSchema` gained the 4.6 keywords**: `minProperties`, `maxProperties` (counted on the raw input like Zod), `uniqueItems`, `contains`, `minContains`, `maxContains`; `minItems`/`maxItems` now bind plain arrays too.
- **Behavior parity**: `emoji` rejects component-only strings (official 4.6 regex); full 4.6 regex namespace (`currencyCode`, `anyString`, `iban`); `tg` (Tajik) locale.
- **Compiler correctness fixes**: AOT lowering no longer skips email/url/uuid format checks, respects regex flags, refuses transform/strict/passthrough/catchall/unique schemas instead of mis-validating them, and models array bounds.

### Known differences

- **Default English message text.** vld's default `en` messages are its own
  wording and differ from Zod's for many checks: `v.string().min(2)` reports
  `String must be at least 2 characters` where Zod says `Too small: expected
  string to have >=2 characters`, and object fields are prefixed with
  `Invalid field "name": `. The issue *structure* (`code`, `path`,
  `expected`, `minimum`, `origin`, ...) follows Zod, so match on
  `issue.code` rather than on message text. Default messages are not
  changed in patch releases, because applications match on them.
- **Error-map paths.** A message function (`{ error: (iss) => ... }`)
  receives the issue fields and `input`; `iss.path` is relative to the
  schema that owns the check (Zod passes the full path).
- **Size checks after a type failure.** Zod's length/size checks run on
  any value that has a `length` or `size`, even after the schema's own type
  check failed, so `z.array(x).min(3)` given `'ab'` reports `invalid_type`
  *and* `too_small` (origin `string`). vld stops at the type failure and
  reports only `invalid_type`.

Every failing check is reported (3.6.0), as in Zod 4: `v.string().min(3).email()`
given `'a'` reports `too_small` and `invalid_format`, in the order the checks
were declared. A check with `{ abort: true }` stops the checks after it, and a
type failure (`int()` given `1.5`) stops the rest, as Zod's fatal issues do.
`issues[0]` is the same issue earlier releases reported alone.

Closed divergences:

- `email()` moved to Zod's official 4.6 pattern (3.0.9) and `lowercase()` /
  `uppercase()` became checks with `toLowerCase()` / `toUpperCase()` as the
  transforms (2026-10). Earlier rounds also aligned `exactOptional`,
  `.required()` key presence, `string().jwt()` header validation,
  `string().url()` WHATWG schemes, `v.json()` value validation, bigint
  `int64()` / `uint64()`, Date-only `v.date()`, `stringbool()` string-only
  inputs, `.check()`'s `{ value, issues }` contract, container size gates,
  per-member issue paths, JSON Schema output (byte-identical key order), and
  coercion edge semantics (`BigInt('')` is `0n`, `String(date)` formatting).

### Ecosystem duck typing (2026-10-27)

Schemas expose a Zod v4 core-shaped `_zod` (`def` with `type` and the
type-specific fields, `traits`, `version` `{4, 6, 7}`, `bag`), and thrown
validation errors carry `_zod.traits.has('$ZodError')`, `name` /
`constructor.name` `ZodError`, and Zod's pretty-printed JSON `message`.
Verified integrations: `@hookform/resolvers`' `zodResolver` converts vld
schema failures into form errors unchanged (guarded in CI by
`npm run verify:ecosystem` against the real npm packages). Note that the
community `zod-to-json-schema` package is effectively zod-v3-only (it
returns an empty schema for real zod v4 objects too); use the built-in
`toJSONSchema()` instead.

The `@oxog/vld/mini` entry is chainable-by-design (the same classes as the
main entry, tree-shakable), so its check semantics match `zod`'s main chain
APIs. Two upstream quirks in `zod/mini`'s own functional surface are NOT
emulated: `zm.array(s, { maxLength })` does not apply Zod 4.6.6's size gate
(while `zm.array(s, { checks: [zm.maxLength(n)] })` does - `zod/mini` is
inconsistent with itself), and `zm._default(value, schema)` uses a
params-object convention unlike `z.string().default(value)`. VLD's
`.max(n)` / `.default(v)` follow the main-chain (and `checks:`-form)
semantics.

Message **text** also differs in the translated locales: translated
summaries keep their own wording (e.g. union messages).

Closed in 3.6.4: member-level Zod 4 surface parity. `string().format` is a `string | null` getter (the internal helper no longer shadows it), string `format` / `minLength` / `maxLength` aggregate over chained checks (`length(7).min(9)` reports 9, `max(10).length(7)` reports max 7), top-level format schemas expose `format` / `minLength` / `maxLength` (`v.httpUrl()` reports format `url`), `refine()` / `superRefine()` / `check()` forward every string format method and getter (Zod returns the same schema type there), `catch()` has `unwrap()` / `removeCatch()`, pipes / transforms / preprocessors / codecs / `stringbool()` have `in` / `out`, `xor()` has `options`, and wrapper forwarding covers `safe()` / `safeExtend()` / `unwrap()`. Known difference: `v.NEVER` stays VLD's always-failing schema (`v.never()`), not Zod's `{ status: 'aborted' }` sentinel. Use `v.never()` for the schema and a returning-`never` transform for aborting.

Closed in 3.4.1: factory-level error params (`v.string("msg")`,
`v.string({ error })`, also for `number`, `boolean`, `bigint` and `date`)
set the schema's own invalid_type message, and message functions passed to
checks receive the issue (`minimum`, `maximum`, `inclusive`, `format`,
`input`, ...) instead of `undefined`.

Closed in 3.0.8/3.0.9: `'~standard'` now returns full issue objects, and
`base64url` enforces Zod 4.6's mod-4 length rule (RFC 4648 unpadded).

## v3.0 highlights (historical baseline)

- **V2 method-memoization**: 21 V2 classes shipped, matching Zod 4.5's "method memoization" optimization. The 3.0.0 head-to-head on `benchmarks/dropin-vs-zod.cjs` showed 3.03x geomean vs Zod 4.6.4 (10/10 wins, semantic-checked); 1.6-10x smaller per instance in the v3.0.5 memory measurement. The current 3.4.0 re-measurement is 3.31x geomean vs Zod 4.6.7.
- **ZodError compatibility layer**: `toZodError()` / `ZodLikeError` / `toZodSafeResult()` for ZodError-shaped errors with `.format()` and `.flatten()`
- **vV2 drop-in factory**: `import { vV2 as v } from '@oxog/vld'` for one-line V2 swap
- **v.setV2Mode(true)**: shipped as a global toggle but never wired to the factories; deprecated in 3.4.1 (it only sets `v.useV2`). Use `vV2`.
- **z alias**: `import { v as z } from '@oxog/vld'` keeps the z.* style
- The 3.0.0 baseline shipped with 109 test suites / 3113 tests; the current 3.3.1 tree has 130 suites / 3620 tests (see [Test results](#test-results-v331))

## Current compatibility baseline

| Area | Contract |
| --- | --- |
| Package paths | `zod`, `zod/mini`, `zod/locales`, `zod/v3`, `zod/v4`, `zod/v4-mini`, `zod/v4/mini`, `zod/v4/core`, and `zod/v4/locales` have VLD equivalents. |
| Modern factories | Array-based `union`, `tuple`, `xor`, `discriminatedUnion`, `enum`, multi-value `literal`, two-schema `record`, and empty `object()` calls are supported. VLD's older rest-argument forms remain available as extensions. |
| String formats | `regexes` mirrors Zod's nested public namespace, UUID versions v1-v8 are supported, URL protocol/hostname filters and normalization use WHATWG `URL`, and `iso.datetime()`/precision/offset/local options are available. |
| Direction API | Every schema exposes `decode`, `encode`, safe variants, async variants, and `spa`; codecs override the backward direction with their inverse transform. Object, array, and tuple schemas recursively encode nested codecs. |
| V2 method-memoization (v3.0) | `vV2.*` and `v.*V2()` ship the Zod 4.5 method-memoization pattern. Part of the 3.31x drop-in geomean vs Zod 4.6.7 (measured on 3.4.0). Opt in per call site or with `import { vV2 as v }`; `v.setV2Mode()` is deprecated and does not swap the `v.*` factories. |
| ZodError adapter (v3.0) | `toZodError()` returns a `ZodLikeError` with `.name === 'ZodError'`, `.issues`, `.format()`, `.flatten()`. `toZodSafeResult()` wraps a `safeParse` result in one call. |
| Defaults | Constant arrays, objects, maps, and sets are shallow-cloned per parse. Factory defaults and direct `.prefault(value)` follow Zod 4 behavior. |
| Records | Key schemas run and may transform keys; non-enumerable and unsafe prototype keys are skipped; invalid keys use the `invalid_key` issue code. |
| JSON Schema | Draft 2020-12 is the default, stripped objects emit `additionalProperties: false`, and unrepresentable schemas throw by default. `{ unrepresentable: "any" }` matches Zod; `{ unrepresentable: "vld" }` enables VLD's richer Map, Set, Date, and BigInt extensions. |
| Composition | Schema instances expose `array`, `or`, `and`, `nonoptional`, `overwrite`, and `toJSONSchema`; tuples support current rest-schema construction and `.rest()`. |
| JSON Schema input | `fromJSONSchema()` accepts boolean schemas, normalizes inputs through JSON, rejects cyclic/BigInt input, and can write discovered metadata to a supplied registry. Zod 4.6 keywords `minProperties`, `maxProperties`, `uniqueItems`, `contains`, `minContains`, `maxContains` are enforced; `minItems`/`maxItems` bind plain arrays. |
| Boolean validation (v3.0.5) | Every schema exposes `.validate(data)` / `.validateAsync(data)` matching Zod 4.6, with a lazily AOT-compiled fast path and `z.withParser()` for externally generated parsers. |
| Module config | Global configuration is shared through `globalThis`, including mixed CJS/ESM use in one process. |
| Release fixes | The differential gate covers absent-key `catch`/`preprocess`, transformed record keys, cloned Map/Set defaults, empty XOR construction, multi-literals, prefaults, and schema direction methods. |
| Error issue structure | VLD produces Zod 4-compatible `VldIssue` objects: `invalid_type` with `expected`/`received`, `too_small`/`too_big` with `minimum`/`maximum`/`origin`/`inclusive`, `invalid_format` with `format`/`origin`/`pattern`, `invalid_value` with `values` array. `parse()` throws `VldError` (not plain `Error`). `v.number()` rejects `Infinity`/`-Infinity`/`NaN` by default like Zod 4. |

## VLD capabilities beyond the compatibility baseline

VLD keeps its zero-runtime-dependency architecture while adding:

- **V2 method-memoization** (v3.0 new): `vV2` drop-in factory and `v.*V2()` factories, 21 V2 classes
- **ZodError compatibility** (v3.0 new): `toZodError()`, `ZodLikeError`, `toZodSafeResult()`
- Built-in bidirectional codec presets (19 codecs)
- 68 locales with lazy loading
- Plugins and lifecycle hooks
- Typed Result API
- CLI tools
- XOR validation
- JSON parsing schemas
- Security hardening
- Release-gated runtime/startup/memory benchmarks

The bundle gate also compares equivalent tree-shaken root-string probes. The current VLD root string probe (`import { string }`, rollup, unminified) is 98.9 KiB versus Zod 4.6.7 at 182.8 KiB, and `@oxog/vld/mini` is 81.1 KiB (`npm run verify:bundle`, re-measured on 3.4.1 on 2026-12-01). That probe is not a size comparison for real schemas: minified with esbuild, a small `object` / `string().email()` / `number().int()` schema is 140.7 KiB with VLD vs 87.8 KiB with Zod 4.6.7 (named imports), and 747.4 KiB vs 443.3 KiB through `import { z }` (measured on 3.4.0, see the website benchmark page).

## Performance — historical baseline (v3.0.5 vs Zod 4.6.4)

Current head-to-head: **3.31x geomean vs Zod 4.6.7** (10/10 wins, semantic-checked on 3.4.0, per-scenario median of five full runs; `benchmarks/dropin-median.cjs` — see `PERFORMANCE.md`), while the adjacent `.validate()` head-to-head is a per-scenario median of five full runs on 2026-12-01, faster in all 6 scenarios (1.5x-31x). The tables below are the v3.0.5 measurement against Zod 4.6.4.

| Schema | VLD vV2 | Zod 4.6.4 | V2 vs Zod |
|---|---:|---:|---:|
| `string().min(1).email()` | 25ms | 51ms | **2.0x faster** |
| `number().int().positive().min(1)` | 7ms | 74ms | **10.3x faster** |
| `object({a:str, b:num})` | 19ms | 43ms | **2.3x faster** |
| `array(string()).min(1).max(100)` | 32ms | 168ms | **5.2x faster** |
| `record(string())` | 72ms | 472ms | **6.5x faster** |
| `literal("active")` | 14ms | 40ms | **2.8x faster** |

*Historical v3.0.5 measurement against Zod 4.6.4: 1M `safeParse` ops, pre-built schemas, Node v24.13.0; geomean 3.03x, 10/10 wins. The 3.4.0 re-measurement against Zod 4.6.7 is 3.31x.*

`.validate()` (boolean, no result object) versus Zod 4.6's own `.validate()`:

| Schema | Zod validate | VLD validate | VLD vs Zod |
|---|---:|---:|---:|
| `string().min(3).max(64).regex()` | 47.27ms | 17.66ms | **2.7x faster** |
| Wide object (12 string fields) | 310.72ms | 13.12ms | **23.7x faster** |
| Nested object (3 levels) | 233.86ms | 31.78ms | **7.4x faster** |
| Array of 50 objects | 2201.22ms | 77.87ms | **28.3x faster** |
| Config object (defaults/optionals) | 107.28ms | 3.45ms | **31.1x faster** |
| `z.iban()` checksum | 91.98ms | 63.32ms | **1.5x faster** |

*Current guarded measurement (`npm run benchmark:validate`): per-scenario median of five runs on 2026-12-01 against VLD 3.4.0 (500k ops, median of 15 runs each, 10k warmup, linux x64, Node 24.15.0); the same medians populate the table on the website benchmark page and in `docs/PERFORMANCE.md`. Across those five runs the config object spanned 23.3x-32.1x, the array 27.2x-29.5x and the wide object 23.0x-24.3x, so the docs quote the 31x per-scenario median rather than the single-run peak.*

| Schema | VLD vV2 | Zod 4.5 | V2 vs Zod |
|---|---:|---:|---:|
| `string().email()` per instance | 400 B | 4210 B | **~10x smaller** |
| Realistic API 10 fields per instance | 4980 B | ~50 KB | **~10x smaller** |

*Historical v3.0.5 memory baseline against Zod 4.5: N=100k, 3-pass GC.*

## Verification

Run:

```bash
npm run build
npm run verify:zod
npm run verify:drop-in
npm test

# Early warning only: install zod@canary without saving, then run
npm run verify:zod:canary
```

`verify:zod` fails unless the installed comparison version exactly matches npm `latest`, when a public path/root/subpath/nested export is missing or has the wrong runtime type, or when the differential behavior suite diverges. The scheduled `.github/workflows/zod-parity.yml` stable job is blocking; its canary job is an early-warning signal for maintainers to evaluate before promoting support.

## Test results (v3.3.3)

- **130 test suites, 3620/3620 tests pass** (no regressions); statement 100% / branch 99.04% / function 100% / line 100% coverage
- **22/22 real-world Zod pattern test** (discriminated union, lazy, preprocess, pipe, brand, pick/omit, merge, extend, catch, default, transform, refine, etc.)
- **455+ differential sweep cases** against the installed Zod 4.6.7 (string formats, container semantics, coercion edges, JSON Schema emission, error issue structure, union/record/object behavior) - accept/reject and issue fields match; default message text is a known difference
- **259/259 Zod public exports** have a VLD equivalent across root, `./mini`, `./v4`, `./v4-mini`, `./v4/core`, `./v4/locales`, `./compile`, and nested namespace entry points
- **366 VLD exports** across all entry points
- 15/15 drop-in application audit cases pass (`examples/dropin/audit.mjs`)

## Upstream sources

- [Zod releases](https://github.com/colinhacks/zod/releases)
- [Zod API](https://zod.dev/api)
- [Zod codecs](https://zod.dev/codecs)
- [Zod JSON Schema](https://zod.dev/json-schema)
- [Zod 4.6 announcement](https://zod.dev/blog/zod-4-6)
- [Zod 4 migration guide](https://zod.dev/v4/changelog)
