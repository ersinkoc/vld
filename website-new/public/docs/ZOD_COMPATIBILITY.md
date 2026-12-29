# Zod compatibility policy

VLD targets **Zod 4.6.7**, the stable npm release checked on 2026-12-29.
The package checks cover all 259 public exports in the comparison and run a
TypeScript application against both libraries. Export coverage alone cannot
guarantee identical behavior for every schema.

## Migrating from Zod

Change the import to `import { z } from '@oxog/vld'`. Run the TypeScript compiler
and compare the parsed values, issue arrays and generated schemas your application
uses. Include invalid inputs, transformed values and async checks.

VLD 3.6.8 aligned the English messages for string, array and number bounds,
email patterns and exact string lengths. A refinement can receive a transformed
string after a recoverable check fails. For release-specific changes see the
[changelog](https://github.com/ersinkoc/vld/blob/main/CHANGELOG.md).

## v3.0.5 highlights — Zod 4.6 parity

- **`.validate()` / `.validateAsync()` on every schema**: boolean validation with no result objects, short-circuiting on the first failed check. Three-tier fast path: explicitly compiled validator -> lazily AOT-compiled (memoized on first call, CSP-safe) -> bound runtime parser. Faster than `zod.validate()` in all 6 head-to-head scenarios, from 1.5x (IBAN checksum) to 31x (config object), per-scenario median of five runs on 2026-12-01 (`npm run benchmark:validate`).
- **`z.iban()`**: electronic IBAN with the ISO 7064 MOD 97-10 checksum (no BigInt), byte-compatible accept/reject set with Zod 4.6.
- **`z.instanceof(Cls).properties(shape)`**: validates class-instance fields in place; the prototype survives parsing.
- **`z.withParser(schema, parser)`**: install an externally generated parser (`INVALID` hands back to the runtime) - the CSP-friendly escape hatch.
- **`fromJSONSchema` gained the 4.6 keywords**: `minProperties`, `maxProperties` (counted on the raw input like Zod), `uniqueItems`, `contains`, `minContains`, `maxContains`; `minItems`/`maxItems` now bind plain arrays too.
- **Behavior parity**: `emoji` rejects component-only strings (official 4.6 regex); full 4.6 regex namespace (`currencyCode`, `anyString`, `iban`); `tg` (Tajik) locale.
- **Compiler correctness fixes**: AOT lowering no longer skips email/url/uuid format checks, respects regex flags, refuses transform/strict/passthrough/catchall/unique schemas instead of mis-validating them, and models array bounds.

### Known differences

- **Error handling.** Check `issue.code` and `issue.path` before displaying
  messages. Some default wording and callback paths can differ. Keep tests
  for custom error maps and for inputs that fail several checks.
- **Generated schemas.** Compare nullable values, numeric limits and references
  in exported JSON Schema and OpenAPI documents. Equivalent constraints can
  have different representations.
- **Runtime integrations.** A dependency that imports Zod directly may still
  install Zod. Check its peer dependencies and test integrations separately.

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

The Mini entry point also supports chaining. Use the typed Zod 4.6.7 APIs
`zm.array(zm.string()).check(zm.maxLength(2))` and
`zm._default(zm.string(), 'fallback')`. The array factory's second argument
is for error customization. Raw internal `checks` arrays are outside its
public TypeScript signature. Standalone Zod Mini can use generic error text
where VLD uses its active locale. Supply a check message for stable wording.

Use `setLocale('tr')` to select Turkish. The test branch also accepts
`z.config(z.locales.tr())` and exposes all 63 Zod locale factory names.
The compatibility suite compares 21 expected types and 16 input values in
each locale. It also checks the issue arrays returned by eight schemas,
including non-finite numbers and invalid dates. The locale error callback
handles type errors, email and common size bounds.
Other issues, including unions, can have different wording or fall back to
VLD's own messages.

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

The bundle gate also compares equivalent tree-shaken root-string probes. The historical VLD root string probe (`import { string }`, rollup, unminified) is 98.9 KiB versus Zod 4.6.7 at 182.8 KiB, and `@oxog/vld/mini` is 81.1 KiB (`npm run verify:bundle`, re-measured on 3.4.1 on 2026-12-01). That probe is not a size comparison for real schemas: minified with esbuild, a small `object` / `string().email()` / `number().int()` schema is 140.7 KiB with VLD vs 87.8 KiB with Zod 4.6.7 (named imports), and 747.4 KiB vs 443.3 KiB through `import { z }` (measured on 3.4.0, see the website benchmark page).

## Performance — historical baseline (v3.0.5 vs Zod 4.6.4)

VLD 3.4.0 head-to-head: **3.31x geomean vs Zod 4.6.7** (10/10 wins, semantic-checked on 3.4.0, per-scenario median of five full runs; `benchmarks/dropin-median.cjs` — see `PERFORMANCE.md`), while the adjacent `.validate()` head-to-head is a per-scenario median of five full runs on 2026-12-01, faster in all 6 scenarios (1.5x-31x). The tables below are the v3.0.5 measurement against Zod 4.6.4.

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

*VLD 3.4.0 guarded measurement (`npm run benchmark:validate`): per-scenario median of five runs on 2026-12-01 against VLD 3.4.0 (500k ops, median of 15 runs each, 10k warmup, linux x64, Node 24.15.0); the same medians populate the table on the website benchmark page and in `docs/PERFORMANCE.md`. Across those five runs the config object spanned 23.3x-32.1x, the array 27.2x-29.5x and the wide object 23.0x-24.3x, so the docs quote the 31x per-scenario median rather than the single-run peak.*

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

## Reproducing the checks

Run `npm run release:check` for the full suite, including build, package,
ecosystem, compatibility, performance and memory checks. The command checks
the installed Zod version against the registry. Run `npm run verify:zod` after
a build for a focused comparison.

## Upstream sources

- [Zod releases](https://github.com/colinhacks/zod/releases)
- [Zod API](https://zod.dev/api)
- [Zod codecs](https://zod.dev/codecs)
- [Zod JSON Schema](https://zod.dev/json-schema)
- [Zod 4.6 announcement](https://zod.dev/blog/zod-4-6)
- [Zod 4 migration guide](https://zod.dev/v4/changelog)
