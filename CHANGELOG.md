# Changelog

All notable changes to VLD will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- Match Zod 4.6.7 invalid type messages across all 63 locale factories, including built-in object names. Preserve the received field for non-finite numbers and invalid dates.
- Throw structured errors from null, undefined, void, never and NaN validators. Reuse the root namespace declaration for its Zod alias.
- Support functional length checks on arrays in Mini and preserve the item input type.
- Expose the 63 Zod locale factories on the root and locale entry points. Honor locale selection through `z.config(z.locales.tr())` and align common Turkish validation messages.
- Match JSON Schema nullable branches, number bounds, regex format precedence and input defaults under transforms.
- Align invalid object fields, discriminator options, number coercion, IP errors and length checks on wrong-type inputs with Zod 4.6.7.
- Preserve array size issues on encode. Run refinements on parsed arrays after lower-bound failures and propagate exceptions thrown by refinement callbacks.
- Use `Invalid input` as the default message for schema `.refine()` failures.
- Continue refinements after nonfatal string format failures, preserving transformed values.
- Match Zod URL cleanup, normalization order, and hostname and protocol issues.
  Emit `uri` and preserve length bounds for string formats in JSON Schema.
- Match Zod 4 English enum, literal, URL and ISO format errors. Include
  ISO patterns in JSON Schema output.
- Run string checks and transforms in declaration order. A bound before
  `trim()` checks the original input, while later refinements see the trimmed value.
- Preserve schema error messages on string format checks and invalid inputs.
  A message set on an individual check takes precedence.
- Report the received type on object and record errors. Preserve string,
  object and record type messages when adding nested field paths.
- Preserve nested paths when encoding object fields and catchall values.

## [3.6.8] - 2026-12-29

### Fixed

- Match Zod 4 English messages for string, array and number bounds. Exact
  string length issues now report `exact: true` and the numeric limit in
  `minimum` or `maximum`. Regex issues include the delimiters and flags.
- Report the same email message and pattern for `z.email()` and `z.string().email()`.
- Pass normalized strings to refinements after recoverable check failures,
  preserving both the original check issue and the refinement issue.

## [3.6.7] - 2026-12-29

### Fixed

- Run object refinements after recoverable string and number check failures.
  Refinements see parsed sibling fields, including defaults and transforms,
  and can report additional issues without parsing the fields again.
- Preserve custom string and number check messages in nested objects.
- Match Zod 4's default English messages for string minimum length and
  array type errors.

## [3.6.6] - 2026-12-29

### Fixed

- Preserve mutable object fields, distinct input and output types, and concrete
  schema types through wrappers, defaults, arrays and discriminated unions.
  Expose `z.RefinementCtx` and `z.ZodObject` for Zod 4 consumers.
- Generate JSON Schema documents from registries with component references
  and render the input side of transformed schemas.
- Keep custom refinement messages intact when adding object field paths.
- Support Zod Mini parsing and JSON Schema generation in MCP SDK consumers.
- Avoid retrying validation after a stack overflow in deeply nested data.

## [3.6.5] - 2026-12-20

### Fixed

- `bin.vld` in `package.json` is now `dist/cli/bin.js` (without a leading
  `./`). `npm publish` no longer reports that the bin path is invalid or that
  it removed the bin entry.

## [3.6.4] - 2026-12-19

### Fixed

- Zod 4 API surface parity on schema members: `v.string().format` is now a
  getter (`string | null`) instead of the internal format helper method; string
  `minLength` / `maxLength` / `format` aggregate across chained checks like
  Zod (`length(7).min(9)` -> `minLength` 9); top-level format schemas
  (`v.email()`, `v.uuid()`, `v.iso.datetime()`, ...) expose `format`,
  `minLength` and `maxLength`; `refine()`, `superRefine()` and `check()`
  forward every string format method/getter of the wrapped schema
  (`v.string().refine(fn).slugify()`, `v.email().refine(fn).format`);
  `v.catch(...)` exposes `unwrap()` / `removeCatch()`; pipes, transforms,
  preprocessors, codecs and `stringbool()` expose `in` / `out`;
  `v.xor([...]).options` is available. Wrapper forwarding also covers
  `safe()`, `safeExtend()` and `unwrap()`.
- A synchronous `parse()` / `safeParse()` / `encode()` that meets an async
  `refine`, `superRefine`, `transform`, `preprocess`, `.with()` check,
  `v.refine()` / `v.transform()` or `refineV2` / `transformV2` callback still
  fails with "Use parseAsync ...", but no longer leaves the callback's promise
  unhandled: a rejection used to surface as an unhandled rejection, which
  crashes Node by default.
- A `refine` or `superRefine` callback that throws while running after a
  non-fatal issue (for example `v.string().min(5).refine(fn)` on `'ab'`) is no
  longer discarded: `parse()` throws it and `safeParse()` reports it, as on the
  success path and in Zod. Only the base issue used to be reported.
- The plugin kernel no longer drops plugin errors unless `debug` is on. With
  the default `errorStrategy: 'throw'`, `remove()` and `dispose()` remove the
  plugins first and then throw the (first) `uninstall` error, and
  `executeOnError()` / `executeOnSuccess()` throw hook errors like the other
  hook runners. `'isolate'` logs the errors it skips with `console.error`
  (prefixed `[vld]`); `'silent'` stays silent. A rejected async `install` /
  `uninstall` hook is logged unless the strategy is `'silent'`, and
  `resetVldKernel()` drops the global kernel even when its `dispose()` rejects.

## [3.6.3] - 2026-12-04

### Fixed

- `v.toJSONSchema()` keeps an object property named `__proto__`: its definition
  was lost (only its `required` entry remained) because it was assigned with the
  prototype setter.
- `v.fromJSONSchema()` enforces a JSON Schema property named `__proto__`. It was
  dropped from the object shape, so a required, typed `__proto__` property
  accepted any value or none.
- An object schema with a `__proto__` key reads that key only when the input
  owns it. An optional `__proto__` field rejected every input without it
  (`Object.prototype` was validated instead), a `.default()` was never applied,
  and `encode()` failed the same way.

## [3.6.2] - 2026-12-03

### Fixed

- `v.discriminatedUnion()` accepts `v.null()` and `v.undefined()` as the
  discriminator of an option, as Zod 4 does. Building such a union threw
  `Discriminator must be a literal or enum schema`.

## [3.6.1] - 2026-12-02

### Documentation

- Every README example is now type-checked and run by
  `tests/readme/readme-examples.test.ts`, with a drift guard that fails when a
  README block changes without the test. Fixed the examples that did not
  compile: `v.uint8array()` is `v.uint8Array()`, `v.nullish()` takes the
  schema it wraps (`v.nullish(v.string())`), and the recursive `v.lazy()`
  example annotates its own type (`v.ZodType<Tree>`) instead of
  `ReturnType<typeof v.lazy>`, which does not type-check. The
  `toRetryMessage()` and error-formatting examples now print their results
  instead of leaving unused locals.

## [3.6.0] - 2026-12-02

### Changed

- **Every failing check is reported, as in Zod 4.** A value that fails several
  checks used to get only the first one's issue; now each failing check adds
  its own, in the order the checks were declared:
  `v.string().min(3).email().safeParse('a')` reports `too_small` and
  `invalid_format`, `v.number().positive().int()` given `-1.5` reports
  `too_small` and `invalid_type`. This covers string, number, bigint and date
  checks, the string formats (`v.email().min(10)`), the `vV2` validators, and
  the same schemas inside objects and arrays. A check created with
  `{ abort: true }` stops the checks (and refinements) after it, and a type
  failure - `int()` given `1.5` - stops the rest, as Zod's fatal issues do.
  Migration: `issues[0]` and its message are the same as before, so code that
  shows the first message (`zodResolver`, `error.issues[0]`, `flatten()`
  first entries) is unaffected; code that counts issues or expects exactly
  one per field now sees one issue per failing check. Use `{ abort: true }`
  on a check to keep the old one-issue behaviour for that check.
  Known difference: Zod still runs length/size checks after a type failure
  on any value with a `length` (`z.array(x).min(3)` given `'ab'` adds a
  `too_small`); vld stops at the type failure.
- `vV2.array()` element failures now report each failing element at its index
  (`path: [1]`, Zod's issue) instead of the first one at the array's path,
  and lower size bounds run after the elements, as `v.array()` does. Its
  `length()` issues use `minimum` / `maximum` with `exact: true`.
- `verify:package` budgets: tarball 630,000 -> 640,000 bytes and `dist/cjs/mini.cjs` 21,000 -> 22,000 bytes, for the per-check issue reporting and the mini factories' error params.
- `verify:bundle` mini-string budget 84,000 -> 86,000 bytes for the
  locale-at-parse message rendering, the schema-level error params and the
  every-failing-check loops (about 85,250 bytes measured).

### Fixed

- `vV2.string()` / `vV2.number()` type errors reported the message of the
  last check in the chain (`vV2.string().email()` given `1` said `Invalid
  email address`); they report the type message now.
- `vV2` issue codes follow Zod: `startsWith()` / `endsWith()` / `includes()`
  report `invalid_format` (were `invalid_string`), `multipleOf()` reports
  `not_multiple_of` with `divisor` (was `custom`), and `lowercase()` /
  `uppercase()` are checks (they transformed the value; `toLowerCase()` /
  `toUpperCase()` still do).
- The `@oxog/vld/mini` factories `array`, `object`, `strictObject`,
  `looseObject`, `tuple`, `record`, `partialRecord`, `union`, `literal`,
  `enumValidator`, `int` and `int32` accept Zod's schema-level params
  (`'msg'`, `{ message }`, `{ error }`), as the main entry does since this
  release; `tuple([items], rest?, params)`, `record(key, value, params)`,
  `union([options], params)` and `enumValidator([values], params)` take the
  Zod argument forms next to the existing ones.
- `deepPartial()` rebuilt arrays, sets, maps and records without their own
  configuration: `v.array(obj).min(1)` accepted `[]` after `deepPartial()`,
  and custom error params were lost. They are kept now.

- **Default messages follow `setLocale()` made after a schema was built.**
  Check messages (`min`, `max`, `length`, `email`, `int`, ...) were rendered
  in the locale active when the schema was created, while object-field
  wrappers used the locale at parse time, so schemas defined at module load -
  before the app called `setLocale()` / `await setLocaleAsync()` - reported
  mixed-language errors such as `Ungültiges Feld "name": String must be at
  least 3 characters`. Default messages are now rendered when a check fails,
  in the current locale (as Zod resolves its locale per issue); messages you
  pass to a check are used as given. This covers `v.*`, `vV2.*` and the
  string formats.
- **Type errors are translated.** `invalid_type` issues (`v.string()` given a
  number, a nested field of the wrong type, `v.undefined()`, `v.nan()`) kept
  the English text `Invalid input: expected string, received number` in every
  locale. Non-English locales now use their "expected X, received Y" message
  (German: `string erwartet, number erhalten`); English keeps Zod's wording
  and the issue fields are unchanged.
- In non-English locales a nested object failure repeated the field prefix
  for every level (`Ungültiges Feld "a": Ungültiges Feld "b": ...`); it now
  keeps one prefix, as in English. `toRetryMessage()` strips the localized
  prefix too.
- **Schema-level error params.** `v.enum(values, params)`,
  `v.literal(value, params)`, `v.union(options, params)`,
  `v.object(shape, params)`, `v.strictObject()` / `v.looseObject()`,
  `v.array(item, params)`, `v.tuple(items, params)`,
  `v.record(key, value, params)`, `v.partialRecord()` and `v.int(params)`
  accepted Zod's `'msg'` / `{ message }` / `{ error }` in their types but
  ignored them. They now set the message of the schema's own issues
  (invalid type, invalid value, unrecognized keys, invalid union, tuple
  length); a message function is called per issue with `input`.
  `string().lowercase(params)` / `uppercase(params)` (and the same on string
  formats such as `v.email()`) also ignored their params.
- `.refine()` / `.superRefine()` followed by `.lowercase()` / `.uppercase()`
  transformed the value instead of checking it (`v.string().refine(f)
  .lowercase()` accepted `'ABC'` as `'abc'`); they are checks there too, as
  on `v.string()` and in Zod. `toLowerCase()` / `toUpperCase()` still
  transform.
- Message functions on `array().length()` / `min()` / `max()`,
  `set()` / `map()` `size()` / `min()` / `max()`, date, bigint and file
  checks are now called per failure with the failing issue and `input`
  (3.5.1 called them once with fixed fields, so a `length()` function saw
  no `code` and both `minimum` and `maximum`). Array `length()` and
  set/map `size()` issues carry `exact: true`, and `v.int()` failures
  `format: 'safeint'`, as in Zod.
- The `z` namespace object was missing `z.ZodCreditCard`, `z.ZodIBAN` and
  `z.ZodInstanceOf` (the root exports existed).

### Documentation

- README and docs no longer call `vV2` a Zod drop-in: the drop-in is
  `import { z } from '@oxog/vld'`. `vV2` is described as what it is, a
  36-factory performance subset returning the V2 classes. Examples that used
  missing `vV2` members (`vV2.coerce.boolean/date/bigint`, `vV2.preprocess`,
  `vV2.refine/transform/pipeline`) now use `v` or the `*V2` names.

## [3.5.1] - 2026-12-02

### Fixed

- **Zod-style error params on array, set, map, date, bigint and file
  checks.** `v.array(s).nonempty({ message: 'Pick one' })`,
  `.min(1, { error: 'Required' })` and the same params on `v.set()`,
  `v.map()`, `v.date()`, `v.bigint()` and `v.file()` checks used the param
  object itself as the issue message, and inside `v.object()` `safeParse()`
  threw `TypeError: iss.message.startsWith is not a function` instead of
  returning a result. The checks now accept the same params as the string
  and number checks: a string, `{ message }`, `{ error }` or a message
  function (called with the check's issue fields such as `minimum`,
  `maximum`, `inclusive`, `divisor`). Plain string messages behave as before.
- `v.string().length(n)` reported a too-long value as a `too_big` issue
  without `maximum` and `inclusive`, so a message function reading
  `iss.maximum` got `undefined`. The issue now carries both, like `max(n)`
  and Zod (`exact` is unchanged).

## [3.5.0] - 2026-12-02

### Added

- `typesVersions` for TypeScript projects with `moduleResolution: "node"` (node10), which ignores `exports`: every public subpath (`@oxog/vld/mini`, `/errors`, `/validators`, `/validators/*`, `/locales/*`, `/v4`, `/v4/mini`, `/compile`, `/cli`, ...) now resolves to its declarations there. The blocked subpaths (`locales/types`, `locales/runtime`, `locales/backup-en` and their `v4/locales/` twins) stay unresolvable.

### Changed

- Declarations: a few type-only imports are written `import { type X }` and the `Locale` union no longer lists `'am'` and `'yo'` twice (the same type). The JavaScript in `dist/` is unchanged.
- Tooling: adopted oxog-standard (vitest 4 instead of Jest with the same tests and coverage thresholds, ESLint 10 with typescript-eslint type-checked rules, TypeScript 5.9, publint and Are The Types Wrong in `test:package`, managed `ci.yml` and `publish.yml`). The `verify:*` gates and performance guards moved from `ci.yml` to `gates.yml`. `publish.yml` publishes `vX.Y.Z` tags to npm through npm Trusted Publishing; the GitHub Release for a tag is created by `github-release.yml` (the former `release.yml`, which never published to npm). The build stays on rollup + terser (`oxog.buildToolReason`). The 3.3.0 detail sections that sat above the release headings are now under [3.3.0]. `examples/codecs.js` is now `examples/codecs.cjs`.

## [3.4.1] - 2026-12-01

### Fixed

- **Message functions now receive the issue.** A function passed as a
  check's message - `v.number().min(18, { error: (iss) => ... })` or
  `.min(18, (iss) => ...)` - was called once with `undefined` (or `{}`) when
  the schema was built, so `iss.minimum` read as `undefined` ("min undefined")
  and destructuring it (`({ minimum }) => ...`) threw a TypeError. It is now
  called per failure with a Zod-style issue: `code`, `origin`,
  `minimum` / `maximum`, `inclusive`, `exact`, `format`, `pattern`,
  `divisor`, ... plus `input`, the value that failed (`path` is relative to
  the schema). This covers the number, string, string-format (`v.email()`
  and friends) and `v.custom()` checks, and the V2 number, string, date,
  bigint and array checks. A message function that throws, or returns
  nothing, keeps the default message: parsing never throws because of it.
  Returning `{ message }` works as in Zod.
- **Factory-level error params.** `v.string("msg")`,
  `v.string({ error: "msg" })`, `v.string({ message: "msg" })` and
  `v.string({ error: (iss) => ... })` were rejected by the types and ignored
  at runtime. They now set the schema's own invalid_type message (a function
  receives the issue with `input`, so `iss.input === undefined` detects a
  missing value) for `v.string()`, `v.number()`, `v.boolean()`, `v.bigint()`
  and `v.date()`, the `z.*` aliases and the `@oxog/vld/mini` factories. The
  message survives chaining (`v.string("msg").min(3)`) and applies inside
  objects, arrays, tuples and records. Without a param nothing changes.
- **`v.ZodType<T>` accepts `v.lazy()` schemas.** The namespace types
  `v.ZodType` / `z.ZodType` / `ZodSchema` / `Schema` defaulted the input type
  to the output type, so `const node: v.ZodType<Node> = v.lazy(...)` did not
  type-check (lazy's input is `unknown`). The input now defaults to
  `unknown`, as in Zod 4; passing it explicitly
  (`v.ZodType<Out, any, In>`) is unchanged.
- **`vV2.enum("a", "b")`** accepted only `"a"` at runtime (the first argument
  was taken as the whole value list) while the types rejected the call. The
  variadic form is now supported and typed, like `v.enum()`.
- **`string().ip({ version: "v4" | "v6" })`** ignored `version` (any IP
  passed) and the types rejected the option. It now restricts the check to
  that family, on `v.string()` and `vV2.string()`.
- V2 `date`, `bigint` and array checks used a `{ message }` object as the
  issue message itself; the message string is used now.
- The `VLD_CAPTURE_STACK` comment in `errors-core.ts` claimed the stack is
  skipped unless the flag is set; `Error`'s constructor always records it.
  The comment now says what the flag does (re-captures it without the
  `VldError` frame).

### Deprecated

- `v.setV2Mode()` / `v.useV2`. The docs described a global switch that makes
  every `v.*` factory return the V2 classes, but no factory ever read the
  flag. It is deprecated (JSDoc `@deprecated`) rather than implemented: a
  process-wide switch would change the classes, default messages and types
  that every module sharing `v` gets. Use `import { vV2 as v }` or the
  `v.*V2()` factories. Calling it still only sets `v.useV2`.

### Documentation

- `docs/ZOD_COMPATIBILITY.md` said the default English messages match Zod's
  verbatim and that the differential sweeps report zero divergences. The
  default messages are vld's own wording (unchanged in this patch, because
  applications match on them); the docs now list that as a known difference
  and recommend matching on `issue.code`.
- README and `docs/*.md` now quote the 2026-12-01 measurements published on
  the website: `.validate()` 1.5x-31x faster than Zod 4.6.7 in all 6
  scenarios (was "34.9x peak" from an older run), memory guard 1.44x less
  total retained heap (the 1.6-10x per-instance figures are labelled as the
  v3.0.5 measurement), current bundle probes, and the esbuild comparison in
  which VLD bundles larger than Zod for real schemas. `setV2Mode` examples
  were replaced with `vV2`.

### Changed

- `verify:bundle` mini-string budget 83,000 -> 84,000 bytes for the
  per-issue message helpers (81,997 -> 83,036 bytes measured).
- New public types: `ErrorMapIssue`, `ErrorMap` (now typed with the issue
  fields and allowed to return `{ message }`), `ErrorParam`,
  `TypeErrorParam`.

## [3.4.0] - 2026-11-30

### Fixed

- **Rejecting a deeply nested invalid value took exponential time.** Arrays,
  tuples, records, maps and sets parse their elements on a fast path and, on
  the first failure, collect issues through each element's `safeParse()`. The
  element that had just failed was therefore validated a second time, and with
  nested collections - recursive `v.lazy()` trees, JSON-like schemas,
  `get children() { ... }` shapes, discriminated-union ASTs - that doubled the
  work at every level: an invalid leaf 18 levels deep ran its check 262,144
  times, ~25 levels took seconds, and a few hundred bytes of hostile JSON nested
  ~1000 levels never finished (a denial-of-service vector for servers that
  validate request bodies). A failed element is now reported from the error its
  `parse()` already threw, whenever that error is exactly what its `safeParse()`
  would report, so rejection is linear in depth. Reported issues, paths,
  messages and parsed data are unchanged: a 4,320-case differential against
  3.3.3 (35 container/wrapper shapes x 5 leaves x 12 inputs x 2 depths, in the
  en, de, ja and fa locales) reports zero differences. The one observable
  difference is for checks that are not pure: a refinement that fails is no
  longer run a second time to collect its issue.
- **Nested failures built a message nobody read at every level.**
  `ZodError.message` (the pretty-printed issue list) was serialized eagerly in
  the constructor, and union errors also read every option's message to build
  the English "Invalid input" text that ignores them. Rejecting a 200-level
  JSON value spent ~2 s formatting intermediate messages. The message is now
  computed on first read and cached, as Zod 4 does; assigning `error.message`
  still works, and its value is unchanged. (Like Zod 4's, a lazily computed
  message is not carried by `structuredClone()`.)
- **CommonJS consumers got ES-module type declarations.** Every `require`
  export condition pointed at the ESM `.d.ts` files, so
  `import vld = require('@oxog/vld')` failed under `module: node16` with
  TS1471 ("only resolves to an ES module") and newer compilers typed the
  require as an ESM import. The package now ships CommonJS declarations
  (`dist/cjs/**/*.d.cts`) and each export lists `types` per condition.
- `verify:ecosystem` failed under `npm run` with npm 12: the nested installs
  inherited `npm_config_allow_scripts`, which project installs reject.

### Added

- `npm run test:package` (`scripts/check-package.mjs`): packs the archive,
  installs it into a scratch project, imports every entry point through ESM
  and CommonJS, type-checks both under NodeNext and Node16, and runs the smoke
  tests in `tests/package/` (including the installed `vld` bin).
- `tests/nested-failure-complexity.test.ts`: call-count regression tests for
  every container and wrapper shape above.

### Changed

- `exports` entries now use per-condition `types`
  (`import: { types, default }`, `require: { types, default }`). Resolution
  for existing ESM, CommonJS and bundler consumers is unchanged.
- `npm run lint` covers `src` and `tests` with `--max-warnings=0`;
  `npm run typecheck` also type-checks the tests (`tsconfig.test.json`);
  `check` / `prepublishOnly` run lint, typecheck, coverage, build and the
  package check. `release:check` (used by `npm run release`) also runs
  `test:package`.
- Package budgets in `verify:package` / `verify:bundle` raised for the CJS
  declarations (+169 files, ~595 KiB packed) and the failure-reuse
  helpers in the lean `string()` bundle (a few hundred bytes).

## [3.3.3] - 2026-11-25

### Changed

- **Email validation no longer pays for two lookaheads.** The published pattern
  carried `(?!^[.])` and `(?!.*\.\.)` in front of a fully general
  `[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+` local part. That shape was the 1.22x
  bottleneck of the drop-in email scenario, and both lookaheads were doing work
  the quantifier structure can express: the local part is now the dot-atom
  `(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]`, which cannot start or
  end on a dot and cannot contain two dots in a row, with no scanning ahead.
  Raw regex cost fell from ~40.8 to ~20.5 ns/op.
- **Zod parity is unchanged, which is the point.** zod 4.6.7 rejects
  `.user@x.com`, `us..er@x.com`, `user..name@x.com` and `user@ex..ample.com`
  exactly like the old pattern did, so simply deleting the lookaheads would have
  bought 1.70x at the price of three divergences. The structural rewrite keeps
  them rejected: a 30-address sweep (apostrophes, edge dots, leading/trailing
  dots, double dots on both sides) against Zod 4.6.7 reports zero divergences,
  and the divergent A/B variant stays in `benchmarks` history as the rejected
  option. `COMPILABLE_FORMATS` derives from the same object, so the AOT compiler
  picked the new pattern up without a change.
- **Measured** (five full drop-in runs, 2026-11-25): the email scenario is
  **34.64 ms against Zod's 52.12 ms (1.50x)**; deleting the lookaheads without
  the structural rewrite measured 1.70x but rejected three addresses Zod
  accepts/refuses differently, so the parity-keeping form is what shipped. The
  same five-run set reports a **3.18x** geomean with 10/10 wins, run-to-run
  3.02x-3.27x, per-scenario 1.50x-6.57x and 3.28x on total time (315 vs 1033
  ms). No API, type or packaging change.

## [3.3.2] - 2026-11-19

### Changed

- Documentation-only patch. npm snapshots the README at publish time, so the
  3.3.1 package page still carried the pre-3.3.1 wording: "up to 32x peak on
  the `validate()` head-to-head" in the feature list and closing summary, and
  "2.8-33x faster than `zod.validate()`" in the API table. This release
  publishes the corrected text - the **34.9x observed peak** from the five
  2026-11-19 runs, and the 3.2-34.9x spread with the `z.iban()` checksum pair
  named as the 1.4x outlier outside it. No runtime, type or packaging change.

## [3.3.1] - 2026-11-18

### Added

- **The whole `z.core` surface on the root namespace.** `v.core` now carries
  every name Zod publishes on `z.core` (312 of them) instead of the 14-value
  base object: classes (`$ZodString`), factories (`_array`, `_check`, ...),
  checks, helpers (`toDotPath`, `mergeValues`, `standardProps`), the compile
  surface and the JSON Schema pass-throughs. `verify:zod` gates the parity: a
  missing name, or one that resolves to `undefined`, fails the release lane.
- **Zero cost when `v.core` is unused.** The surface is a plain object of
  getters in `src/v4/core/root-surface.ts` with no imports and no module-scope
  work, so a bundle that never reads a core name drops it entirely:
  `verify:bundle` stays at 96.0 KiB root / 78.2 KiB mini (Zod 4.6.7: 182.8
  KiB). Measured alternatives: a Proxy resolving the same names from `v` cost
  611 KiB because the whole namespace escaped to the bundler, and a
  `@__PURE__`-annotated lazy initializer is stripped by terser.
- **Zod call-shape adapters for the `_*` factories.** `_array($ZodArray, s)`,
  `_record($ZodRecord, k, v)`, `_check(fn)` (payload-issues form) and the rest
  accept Zod's optional leading class argument on both `v.core` and
  `v4/core`, with stable function identity per read.

### Fixed

- `v4/core` `_success` returned a `ParseResult` object instead of a schema; it
  now builds the always-succeeding schema its Zod name promises.
- `v4/core` `_iban` dropped the caller's message parameter.
- `NodeJS.CallSite` no longer leaks into `dist/index.d.ts` through the core
  surface's error placeholders, which broke consumers without `@types/node`
  (`TS2503: Cannot find namespace 'NodeJS'`).

### Changed

- The generated object parser keeps its state per parser instead of a shared
  module-level failure record and writes the failure position only on the
  reject path (`object-jit.ts`). `object.ts` collapses its three parse paths
  into one `parseObject` helper and drops the `recordedIssues` sentinel.
- `tests/root-core-surface.test.ts` holds the root surface and the `v4/core`
  subpath to identical behavior: helpers, `_min`/`_max` bounds across
  number/bigint/Date, the `isValid*` formats and every `_*` adapter in both
  call forms.
- The memory guard takes **5 fresh-process samples instead of 3** and prints the
  total/failure ratios to three decimals. One GC-timing outlier can retain a few
  hundred KiB of extra schema heap and move the aggregate from 1.44x to 1.40x
  (1.398x actual), which tripped the 1.4x floor on a 3-sample run; a median of 5
  samples absorbs it and the floor itself is unchanged.
- The README guarded table now lists all 11 `performance-guard.cjs` scenarios as
  the per-scenario median of three runs (2026-11-18), and the `.validate()`
  tables in `docs/PERFORMANCE.md`, `docs/ZOD_COMPATIBILITY.md` and the website
  share the per-scenario median of five `.validate()` runs on 2026-11-19
  (2026-11-18 single-run numbers before that). Those five runs put the
  per-scenario peak at 34.9x (config object) against a 29.7x five-run
  median, so the docs quote the **34.9x observed peak** instead of a rounded
  ceiling: a round number sat close enough to the measured peak that one warm
  run could contradict it.

- That guarded table is generated, not hand-copied: `npm run docs:guarded-table`
  (`scripts/sync-guarded-table.cjs`) runs `benchmark:guard:built` three times and
  writes the per-scenario medians between the `guarded-table` markers in
  `README.md` and `docs/PERFORMANCE.md`, then refreshes the
  `website-new/public/docs` copy, so the two documents cannot drift.

## [3.3.0] - 2026-10-28

CSP-safe validation and LLM retry tooling on top of the 3.2.0 drop-in
hardening: an interpreter fallback for  where 
is blocked, and measured-design error/schema tooling for structured-output
retry loops.

### Added (2026-10-28 - CSP interpreter walker)

- **`validate-walker.ts` - the interpreter fallback for `v.compile()` in
  CSP environments** (edge runtimes, MV3 extensions, strict CSP where
  `new Function` throws). A structural pass (`isWalkable`) decides whether
  the schema graph can be interpreted; if so, `walkValid` answers
  validate-only verdicts by calling the runtime parser's own check
  closures (plain functions or `{ fn }` records), so verdicts cannot
  diverge from `safeParse`. Wiring: the `.validate()` ladder now resolves
  AOT -> walker -> runtime parser; `compile()`'s EvalError degrade path
  installs the walker in `_zod.bag`; `compile({ JITless: true })` uses it
  instead of a bare runtime clone. Parse output semantics are unchanged
  (the walker cannot prove output identity, so parse/safeParse keep the
  runtime path).
- **Measured** (5-field object schema): invalid input **~12M ops/s via
  the walker vs ~0.05M via runtime safeParse** (the walker allocates
  nothing on rejection - no issues, no error object); valid input ~3M vs
  ~5M (the runtime parser wins the happy path because it builds the
  output anyway; the walker is for boolean validation under CSP). 50
  dedicated tests: a safeParse equivalence battery over 24 schema shapes,
  null-safety for 11 un-walkable graph kinds, and CSP simulation by
  monkey-patching `globalThis.Function`.

### Added (2026-10-28 - LLM error tooling)

- **toRetryMessage(failure, { input?, limit? })**: a validation failure
  as the compact string to send back to a model in a retry loop -
  where: what was expected, got what arrived. Enum vocabularies named
  verbatim, object-field wrappers stripped, container values suppressed,
  long strings truncated, multipleOf(0.01) phrased as rounded to 2
  decimal places. Design follows ata-validator measured retry-message
  experiment: 0/30 to 30/30 recovery when internal vocabularies are
  named. Received values are recovered by walking each issue path into
  the caller-supplied original input - vld issues stay allocation-free.
- **describeSchema(schema)**: the constraints as prose for the prompt
  that asks for the first attempt, derived from the schema so the two
  cannot drift (ata measurement: 0/30 to 23/30 first-attempt validity
  vs a careful hand-written description). Un-walkable kinds render as
  any rather than guessed at.
- Both exported from the package root; 41 dedicated tests across three
  files.

### Fixed

- hoist-root-exports build step: the syntax gate used new Function, which
  cannot parse the ESM dist entry (import statements) - the gate falsely
  rejected valid output and stopped the build chain mid-way. Now checks
  via node --check on a temporary .mjs, and the cut-point scanner skips
  regex literals so a brace inside a pattern can no longer desync the
  depth counter into a mid-expression splice.

## [3.2.0] - 2026-10-27

### Changed (release prep)

- Docs and claims refreshed to the 3.2.0 baseline: package description and
  README now state the real catalog size (68 languages, every zod locale
  code), and PERFORMANCE.md gains the measured esbuild tree-shaking rows
  (root NEVER 68.5 KiB, realistic schema 124.8 KiB).
- Startup guard cold floors recalibrated 0.85/0.9 -> 0.6/0.65: the eager
  CJS locale aggregator now reads 68 locale chunks at require time (~35ms
  cold I/O on Windows/NTFS). The warm-parse floor (1.25x) is unchanged
  and measures 2.9-3.5x in practice.


Drop-in hardening: ecosystem duck typing, ZodError parity, and tree-shaking
foundations from the 2026-10-26 competitive audit against zod 4.6.7.

### Added

- **Zod v4 core introspection on every schema** (`_zod`): `def` (with
  `type` plus `shape`/`element`/`options`/`values`/`innerType`/`getter`/
  `left`/`right`/`keyType`/`valueType` where applicable), `traits`
  (`ZodObject`, `$ZodObject`, `ZodType`, `$ZodType`, ...), `version`
  (`{major: 4, minor: 6, patch: 7}`) and `bag`, memoized per schema and
  layered over the legacy `typeName`/`config` fields. Ecosystem libraries
  that duck-type zod v4 schemas (e.g. `@hookform/resolvers`) now work with
  vld schemas unchanged.
- **`verify:ecosystem` release gate**: installs the real
  `@hookform/resolvers` + `react-hook-form` + `react` from npm against
  the built package and proves `zodResolver`, the `_zod` surface and
  ZodError parity end to end.
- **`verify:treeshake` release gate**: rolls three representative imports
  from the built dist (single sentinel, realistic object/string/number
  schema, mini single factory) and fails on budget regressions.

### Changed

- **`ZodError` message/name parity**: `error.message` is now Zod's
  pretty-printed issue list (`JSON.stringify(issues, null, 2)`, BigInt
  values as strings), `error.name` and `error.constructor.name` report
  `ZodError`, and thrown errors carry `_zod.traits` with
  `ZodError`/`$ZodError`. Single-issue messages are no longer bare
  issue text; assert on `error.issues[0].message` for that.
- **Cycle-free composition**: `VldArray`/`VldUnion`/`VldIntersection`
  moved into `validators/base.ts` (their old modules re-export them), so
  `.array()`/`.or()`/`.and()` need no late wiring; `.toJSONSchema()`
  is late-bound through `configureToJSONSchema` to keep base free of the
  base -> to-json-schema -> base cycle that broke ts-jest coverage.
- **JSON Schema module split**: `utils/json-schema.ts` is now a shim over
  `utils/to-json-schema.ts` (validator-import-free serializer) and
  `utils/from-json-schema.ts` (builder), and `itemShape` moved to
  `validators/item-shape.ts`. Measured effect (rollup, mirrors Vite
  production): single-sentinel import 70.8 KB, realistic schema 129 KB,
  mini single factory 93 KB, all guarded.
### Changed (2026-10-27, second pass - esbuild root-entry pins)

- **Root named exports no longer evaluate the `v` namespace at import
  time** under any bundler: the ten module-scope `v.catch`/`v.enum`/... 
  property reads now reference hoisted factory consts, and the
  `export const { ... } = v` destructuring re-export is replaced at build
  time by `scripts/hoist-root-exports.cjs` (wired into `npm run build`,
  ESM artifacts only - CJS is never tree-shaken). Identities are
  preserved (`v.string === string`, `v._default === _default`).
- **The serializer import bypasses the `utils/json-schema` shim**: index
  imports `to-json-schema` directly so bundlers cannot pull the
  builder (which references every validator) through the shim.
- **`verify:treeshake` now also guards esbuild** (new devDependency,
  needs >= 0.26 for the relevant fixes; budgets 300/360 KB):
  `import { NEVER }` 463.9 -> 265.6 KB, realistic schema 463.9 -> 314.9 KB.
  Rollup/Vite numbers unchanged (70.8/129.1/93.3 KB). Remaining esbuild
  weight is the eager 33-locale registration (~143 KB raw) plus the
  late-bound serializer - documented as the next lever in next.md.
### Changed (2026-10-27, third pass - the esbuild cascade closes)

- **Built-in locale registration is now lazy**: the 33 locale tables
  register on the first call to setLocale / getSupportedLocales /
  isLocaleSupported / isLocaleLoaded / getMessagesForLocale instead of at
  import time (registerLocale deliberately does not trigger it, so
  custom-locale bundles stay small). setLocale("tr") keeps working out
  of the box; nothing observable moves except the registration moment.
- **NEVER is a single hoisted sentinel**: the VldNever.create() call used
  to live inside the core and v object literals - a call embedded in a
  literal keeps the whole literal (and its references) alive under
  esbuild, which is what chained the locale namespace into every bundle.
  Both literals now reference one shared const.
- **Net effect (esbuild, guarded at 90/160 KB)**: root `import { NEVER }`
  463.9 -> **68.5 KB** (zod: 88 KB for the same probe), realistic
  object/string/number schema 463.9 -> **124.8 KB**. Rollup/Vite numbers
  unchanged (70.7 / 128.9 / 93.1 KB).

### Added (2026-10-27, fourth pass - 10 new locales)

- **10 ported locales**: Ukrainian (`uk`), Belarusian (`be`), Bulgarian
  (`bg`), Czech (`cs`), Greek (`el`), Hungarian (`hu`), Romanian (`ro`),
  Croatian (`hr`), Slovenian (`sl`), Hebrew (`he`) - full 71-key catalogs,
  registered through both the eager builtin path (lazy on first locale API
  call) and the dynamic `@oxog/vld/locales/lazy` loaders. Catalog 43
  locales total (zod ships 63; the remaining long-tail languages are
  documented as community-PR slots in next.md). Smoke tests: 32 cases
  covering support, switching, localized messages, lazy loading and
  catalog-key parity with the `en` template.

### Added (2026-10-27, fifth pass - 14 more locales, 57 total)

- **Second-round locale ports**: Azerbaijani (`az`), Catalan (`ca`),
  Esperanto (`eo`), Persian (`fa`), Canadian French (`fr-CA`, with Quebec
  "courriel" terminology), Icelandic (`is`), Lithuanian (`lt`),
  Macedonian (`mk`), Malay (`ms`), Norwegian Nynorsk (`nn`), Urdu (`ur`),
  Uzbek (`uz`), Simplified Chinese mainland (`zh-CN`, aliasing the base
  zh catalog) and Traditional Chinese Taiwan (`zh-TW`, converted with
  Taiwan-standard terminology - 物件/字串/布林/檔案/位元組/函式/支援).
  The catalog now covers 57 locales (zod: 63; the remaining six
  long-tail languages stay documented as community-PR slots). Two stale
  locale tests updated: `is`/`fr-CA` moved from English fallback to full
  translations, so still-fallback languages like `sq` now demonstrate the
  English fallback path.

### Added (2026-10-27, final pass - every zod locale code covered, 68 total)

- **Final-round locale ports**: Armenian (`hy`), Georgian (`ka`), Tamil
  (`ta`), Turkmen (`tk`), Pashto (`ps`), Central Kurdish/Sorani (`ckb`),
  Yoruba (`yo`), Khmer (`km`), Ottoman Turkish (`ota`, Arabic script,
  terminology cross-checked against zod's ota catalog), plus `kh` and
  `ua` mirroring zod's deprecated aliases (kh -> km, ua -> uk). The
  catalog now covers **every locale code zod 4.6.7 ships** - 68 vld
  locales vs zod's 63 (vld adds af, es-MX, pt-BR-v4, sw, zh as extras).
  Package ceilings updated accordingly (+33 dist files).

## [3.1.0] - 2026-10-23

Complete zod 4.6.7 parity: every behavioral, error-formatting and JSON Schema
differential sweep reports zero divergences, the full release gate passes end
to end, and `v.compile()` degrades gracefully in CSP environments.

### Added

- **A mini-entry differential battery** (`.temp_files/sweep_mini.cjs`, 50
  cases): `@oxog/vld/mini` vs `zod/mini` across primitives, string checks
  and composites, plus behavioral smokes of the built `dist/index.js`,
  `dist/cjs/index.cjs` and `dist/mini.js` artifacts. One real bug found and
  fixed:

### Changed (found by the mini battery)

- **`@oxog/vld/mini` composite factories accept Zod's array signatures**:
  `union([a, b])`, `discriminatedUnion('t', [...])` and `xor([...])` treated
  the array as a single option (every input failed). All three now accept
  both the array and rest-argument forms, like the main and `vV2` factories.
- Documented two upstream `zod/mini` quirks that VLD deliberately does not
  emulate (constructor-param `maxLength` skips the 4.6.6 size gate that the
  `checks:` form applies; `_default` uses a params-object convention).


- **A second differential battery** (`.temp_files/sweep_full2.ts`, 111 cases)
  covering object transforms (pick/omit/extend/merge/required-mask/partial-mask),
  wrappers (nonoptional, brand, readonly, function defaults/prefaults/catches),
  the full coerce family, pipes, multi-issue ordering, prototype/symbol key
  handling, lazy recursion, JSON Schema of transforms and the Standard Schema
  interface. Four more divergences found and closed:

### Changed (found by the second battery)

- **`.required()` fields report `expected: "nonoptional"`** for a missing key
  or an explicit `undefined` (Zod): peeled optionals are wrapped in
  `optional(...).nonoptional()` so the undefined check wins over the base
  schema's type error. Defaulted/caught fields keep their presence semantics.
- **Parse paths strip only `__proto__`** (Zod): own `constructor` and
  `prototype` keys now pass through as data in records, passthrough objects
  and catchall validation - an own-property assignment never touches
  `Object.prototype`, which stays clean. Encode paths keep the full
  dangerous-key filter.
- **`VldIssue.path` widened to `PropertyKey[]`** (Zod's type): record keys
  that are symbols keep the raw symbol in the issue path instead of the
  `"Symbol(s)"` string form.
- Record issue paths carry the raw key (strings stay strings, symbols stay
  symbols), matching Zod's `prefixIssues`.


- **A 294-case full-surface differential battery** (`.temp_files/sweep_full.ts`)
  covering every validator family, wrapper, refinement and async path found
  two more real divergences, both closed:

### Changed (found by the full-surface battery)

- **Union single-survivor rule (Zod's `handleUnionResults`)**: when the type
  checks eliminate every option but one and that option fails a
  refinement/bounds check, its issues surface directly instead of an
  `invalid_union` wrapper (`custom`, `too_small`, `too_big`,
  `invalid_format`, `unrecognized_keys` continue; `invalid_type` /
  `invalid_value` abort). Applies to V1 and V2, sync and async.
- **`vV2.union` and `vV2.tuple` accept Zod's array signature**
  (`vV2.union([a, b])` previously treated the array as a single option);
  `vV2.union` failures now produce the `invalid_union` shape instead of a
  bare `custom` message error.
- **Exhaustive records report unrecognized keys alongside missing ones**
  (Zod): `record(enum(['a','b']), number())` on `{c: 1}` lists the missing
  `a`/`b` values AND the `unrecognized_keys` issue for `c`.


- **`verify:zod` joined the `release:check` chain** (it was documented as
  part of the gate but had drifted out of the script): 259/259 exports
  re-checked against the installed zod 4.6.7 on every release run.
- **Performance guard samples interleaved**: the guard measured VLD to
  completion and then Zod, handing the second side a warmed-up CPU and
  making borderline cases (simple object parse) flap between 1.08x and
  1.85x. Samples now alternate sides; four consecutive runs pass at
  1.52-1.81x with thresholds unchanged.
- **Performance claims re-measured against zod 4.6.7**: the honest
  head-to-head still wins 10/10, at **2.56x geomean** (zod itself got
  faster since the 3.03x-vs-4.6.4 measurement). Website and performance
  docs updated; the 3.03x figure stays only as a version-pinned historical
  note.
- **`v.compile()` interpreter fallback**: when `new Function` is blocked
  (edge runtimes, MV3 extensions, strict CSP), compile now returns the
  runtime-backed schema with identical verdicts instead of throwing a raw
  `EvalError` - the same degradation `.validate()` already had.

Parity baseline moved to **zod 4.6.7**. Zod 4.6.6 introduced the container
size gate and a record typing fix; porting it surfaced a family of older
container-reporting divergences which are closed here as well.

### Changed (Zod 4.6.6 port)

- **Arrays, sets and maps over an upper size bound now fail before any
  element is parsed** (Zod 4.6.6 `capSize`): `array/set/map.max()` and
  `.length()`/`.size()` on oversized input report only the `too_big` issue and
  never parse members - in the sync, async and compiled paths.
- **Lower bounds now run after member parsing** (Zod): an undersized
  `array/set/map` reports its `too_small` issue alongside - not instead of -
  the member issues, in the sync and async paths.
- **Rest-less tuples gate arity first**: an undersized tuple reports only
  `too_small` (elements never parsed); an oversized one reports `too_big`
  before any element issue. A tuple **with** a rest schema performs no arity
  check: omitted slots run through their schemas with `undefined` (Zod).
- **Record exhaustive keys run through the key schema first** (Zod): a
  declared enum key the key schema rejects (e.g. `.refine(() => false)`)
  produces an `invalid_key` issue at `[key]` with origin `record`, not a value
  issue. Numeric-string keys keep their numeric retry in collection mode.

### Changed (container issue reporting, Zod-exact)

- Sync `array`/`tuple`/`record`/`map`/`set` failures now re-collect through
  the member schemas, so every failing member carries its own issue with the
  full path (`[index, ...]`, `["key", ...]`) and `expected`, instead of one
  flattened container issue at the root. Nested cases such as
  `invalid_type@[0,"a"]` now match Zod exactly (sync and async agree).
- Map entries follow Zod's `handleMapResult`: failures on a property-key-shaped
  key are prefixed with that key; failures on other keys collapse into one
  `invalid_key` / `invalid_element` issue at the map root carrying the nested
  issues (and `key` for `invalid_element`). Async map keys no longer produce
  `invalid_key` for primitive keys.
- Set member issues carry no index segment (Zod), in both paths.
- Intersections surface the failing side's own issues (concatenated when both
  sides fail structurally) instead of a wrapped "Intersection validation
  failed" error; unrecognized-key reconciliation is unchanged.
- `invalid_type` issues no longer expose a `received` field (Zod 4 exposes
  `expected` only; the received type stays in the message), and object field
  issues now carry `expected` for simple-mode fields.

### Changed (JSON Schema output, Zod-exact)

- Format checks emit Zod's exact `pattern` alongside `format` (email, uuid,
  date, time, ipv4, ipv6, cidrv6, ...); `time` emits the pattern without a
  format keyword and `jwt` the format without a pattern, as in Zod.
- Primitive unions collapse to a `type` array; string enums emit
  `type: "string"` with `enum`; `literal(null)` adds `const: null`;
  passthrough objects use the permissive empty schema (`{}`) instead of
  `true`; records always emit `propertyNames` (`{type:"string"}` for plain
  string keys); merged intersections drop permissive `additionalProperties`;
  `$schema` leads the document.
- Template-literal patterns follow Zod's exact forms: bare number/bigint
  (bigint accepts the trailing `n`), non-capturing boolean alternation,
  nested capturing groups for unions, and `{0,}` for a bare string slot -
  which means `templateLiteral('prefix-', v.string())` now accepts
  `'prefix-'` (use `v.string().min(1)` for the old behaviour).
- The unrepresentable-transform error message matches Zod's wording
  ("Transforms cannot be represented in JSON Schema").

### Changed (documented divergences closed)

- **`exactOptional` now matches Zod end to end**: parsed directly it
  delegates to the inner schema (so `exactOptional(string)` rejects
  `undefined`), an object field may still be omitted entirely, and an
  explicit `{ a: undefined }` is rejected with `invalid_type@["a"]`.
  Inside an object the field is never invoked when the key is absent.
- **`.required()` requires key presence for defaulted and caught fields**
  (Zod): a missing key reports `invalid_type@["a"]` with
  `expected: "nonoptional"`; an explicit `undefined` still lets the default
  run. Applies to the masked form too.
- **`string().jwt()` validates the token header** (Zod): the base64 header
  must decode to a JSON object with an `alg` (and `typ "JWT"` when present);
  `{ alg }` is honoured. The regex-only shortcut is gone.
- **`string().url()` accepts every WHATWG-parseable scheme** (Zod): ftp,
  mailto and friends pass; `hostname` / `protocol` constraint options were
  added. `stringV2().url()` follows via the shared predicate.
- **`stringV2().length(n)` reports `too_small` when the string is short**
  (it always reported `too_big`); `exact: true` joins the issue like Zod.
- **`regexes.datetime` is the strict RFC 3339 form** (seconds required with
  `Z` or an offset); the lenient builder was removed.
- **`isValidIPv6` rejects zone IDs** (`fe80::1%eth0`), agreeing with the
  format validators and Zod.
- **JSON Schema key order matches Zod byte-for-byte**: array size bounds
  lead, tuples read `type, prefixItems, items, minItems, maxItems`, records
  read `type, propertyNames, additionalProperties, required`, and
  `default`/`catch` schemas lead with the `default` key. The differential
  sweep now reports zero diffs.

### Changed (final documented divergences closed - full Zod alignment)

- **`v.json()` validates JSON-compatible values** (Zod's `z.json()`): a
  recursive string / finite number / boolean / null / plain-object / array
  check. Strings are no longer parsed; failures report one top-level
  `invalid_union` listing every option's issue. `toJSONSchema` emits Zod's
  recursive anyOf with `$ref: "#"`.
- **`int64()` / `uint64()` are bigint schemas** with Zod's 64-bit range
  checks (`-2^63..2^63-1` and `0..2^64-1`, `too_small` / `too_big` with
  origin `bigint`). `v.dateLegacy()` keeps the old coercing date behaviour.
- **`v.date()` accepts only Date instances** (Zod); use `v.coerce.date()` or
  `v.dateLegacy()` for string / number input. The compiled validator agrees.
- **`v.stringbool()` rejects actual booleans** (Zod: only the configured
  strings pass).
- **`lowercase()` / `uppercase()` are checks** reporting
  `invalid_format` (Zod); `toLowerCase()` / `toUpperCase()` remain the
  transforms. Affix checks (`startsWith` / `endsWith` / `includes`) report
  `invalid_format` with `starts_with` / `ends_with` / `includes`.
- **`.check(fn)` uses Zod's ctx contract**: the function receives
  `{ value, issues }` and fails by pushing raw issues; the return value is
  ignored. Check schemas (`z.minimum(5)`, any VldBase) still validate the
  output value. A standalone `v.check(fn)` now returns an opaque check for
  `.check(...)` (Zod); the previous boolean-predicate form moved to
  `.refine(fn)`.
- **`stringV2().length(n)` reports `too_small` when short** (Zod) and
  `regexes.datetime` is the strict RFC 3339 form; `isValidIPv6` rejects
  zone IDs.
- **Coercion edge semantics follow the JS constructors** (Zod):
  `coerce.bigint('')` is `0n` (`BigInt('')`), `coerce.string(date)` uses
  `String(date)` (locale format, `'Invalid Date'`), and errors stringify
  with their name (`'Error: message'`).

With this round every behavioral sweep against zod 4.6.7 reports zero
divergences (formats, types, r3, r4, size gate, fromJSONSchema,
toJSONSchema). Remaining known differences are message-text level only
(union summaries, locale wording).

### Changed (error-formatting and message parity - zero sweep output)

- **`treeifyError` routes non-string path segments into `items`** (Zod):
  symbols (and any non-string segment) key the items array instead of the
  properties record, so a symbol-keyed issue is invisible to `JSON.stringify`
  exactly like Zod's tree while remaining reachable at runtime.
- **`flattenError` and `formatError` keep raw path keys** (Zod): a symbol
  segment stays a symbol as the field key instead of the `"Symbol(s)"`
  string form.
- **The default `en` `invalid_union` message is Zod's bare `Invalid input`**;
  the per-option branch issues stay on the issue's `errors` array. Other
  locales keep their translated summaries (checked as strings).
- `docs/ZOD_COMPATIBILITY.md` now records **zero known intentional
  differences**; the stale email/lowercase rows were removed and the audit
  line reflects zod 4.6.7 with all behavioral sweeps at zero divergences.

With this round even the error-formatting differential sweep prints nothing:
every formatter (treeify, flatten, prettify, format) matches Zod for the
issue sets it covers.

### Fixed (release gate restoration)

- **Coverage restored to 100/99/100/100** with new suites for the
  required-presence paths (all three parse paths, the mask form, caught
  fields), `json()` async branches, standalone `refine`, the Invalid Date
  throw, custom-message fallbacks across V1/V2 checks, `url()` /
  `jwt()` option-object detection, plain-Error wraps in every V2 container,
  and mixed meta-less/meta check chains.
- **Two real bugs found by that coverage work**: the sync `.required()`
  presence guard re-prefixed its issue path (`["a","a"]`) - it now runs as
  a pre-pass before the field loop - and `required(mask)` enforced presence
  for unmasked defaulted keys.
- Dead code removed: the never-taken kind-less fallback in set/map size
  checks and the unreachable meta-pad fallback in `_metasForExistingChecks`
  (every check method ships its own meta).
- `verify:ascii` violations fixed (em-dash comment; glyph and Unicode
  literals now `\u`-escaped in expectations).
- Zod's ipv6/cidrv6 JSON Schema pattern sources deduplicated behind
  `ZOD_IPV6_PATTERN_SOURCE` / `ZOD_CIDRV6_PATTERN_SOURCE`.
- Package size budgets updated for the parity surface (324 -> 372 KiB
  packed; mini 10.5 / 19.7 KiB) and the drop-in app now expects Zod's
  type-array union JSON Schema. **`npm run release:check` passes end to
  end** (exit 0).

### Fixed

- Zod #6652 (size before elements) and #6645 (record output/input typing)
  were reviewed against VLD's own type surface; record inference needed no
  change, the runtime behaviour is covered above.
- Coverage restored to 100% statements/functions/lines and >=99% branches with
  the new collector paths; `npm run benchmark:guard` passes (average 5.6x
  faster than Zod).

## [3.0.10] - 2026-09-15

### Changed

- Parity baseline moved to **zod 4.6.5** (`devDependency` + lockfile). The
  259-export surface, the 1400-case differential sweep, and the full test
  suite are green against it; 4.6.5 introduced no observable behavior change.

## [3.0.9] - 2026-09-13

### Changed

- **`base64url` now enforces Zod 4.6's mod-4 length rule** (RFC 4648 unpadded,
  official 4.6 regex): strings like `"a"` or `"abcde"` that are charset-valid
  but not valid base64url encodings are rejected by both `.base64url()` and
  `z.base64url()`. Aligns with Zod 4.6's base64 pattern rework.
- Known-differences documentation now lists the `z.lowercase()`/`z.uppercase()`
  API semantics (VLD ships them as transform aliases; Zod treats them as
  checks) alongside the email pattern difference.
- A 1400-case differential sweep (every string format, primitive type, and
  composite schema, vld vs zod@4.6.4) shows no accept/reject divergence left
  on the `z.*` drop-in surface beyond the two documented items.

## [3.0.8] - 2026-09-13

### Changed

- **Standard Schema `'~standard'` now returns full issue objects** (`code`,
  `path`, `expected`, `message`, ...) on failure, matching Zod's surface.
  Previously it collapsed everything into `[{ message }]`. Consumers reading
  only `.message` are unaffected; the last known intentional drop-in
  difference besides the email pattern is now closed.

## [3.0.7] - 2026-09-13

### Fixed

- **3.0.6 shipped a stale `dist/`** - the repo's `.npmrc` sets `ignore-scripts=true`,
  which also disables npm's `prepack`/`prepublishOnly` lifecycle hooks, so the
  3.0.6 tarball was packaged from a build older than the lazy-locale fix and
  `setLocaleAsync('tg')` still failed there. 3.0.7 republishes with a fresh
  build (verified: `isLocaleSupported('tg')` is true in the published
  `dist/locales/lazy`). Prefer `>= 3.0.7`; 3.0.6 is deprecated.

## [3.0.6] - 2026-09-13

### Fixed

- **Lazy locale loader registry was missing `tg`** - `setLocaleAsync('tg')` threw in
  the shipped 3.0.5 even though the eager locale index and `zod/v4/locales` parity
  export advertised Tajik. The loader now dynamic-imports `./tg`.
- The same registry was silently missing `sk`, `gu`, `kn` and `ne` since their
  v2.4.0 additions; `isLocaleSupported()`/`getSupportedLocales()` now list all
  31 translated locales consistently between the eager and lazy entry points.

## [3.0.5] - 2026-09-13

### Added — Zod 4.6 parity

VLD now tracks Zod 4.6 (`devDependency` bumped to `^4.6.4`;
`npm run verify:zod` passes against all 259 public zod exports).

- **`.validate()` / `.validateAsync()` on every schema.** Boolean validation
  without result objects, short-circuiting on the first failed check, with the
  same three-tier fast path Zod 4.6 uses: an explicitly compiled validator
  (`z.compile` / `z.withParser`), a lazily AOT-compiled validator memoized on
  first call, then a bound runtime `safeParse`. Measured against
  `zod@4.6.4 .validate()` (500k ops, median of 15): string 2.8x, wide object
  30x, nested object 9.3x, array-of-objects 30x, defaults/optionals 33x,
  iban 1.5x. New guard: `npm run benchmark:validate`.
- **`z.iban()`** — electronic IBAN format: pattern `/^[A-Z]{2}(?!00|01|99)\d{2}[A-Z0-9]{11,30}$/`
  plus the ISO 7064 MOD 97-10 checksum (no BigInt), matching zod's accept/reject
  set. Also exported top-level, as `ZodIBAN`/`ZodMiniIBAN` aliases, and via
  `isValidIBAN` / `regexes.iban`.
- **`z.instanceof(Cls).properties(shape)`** — validates the instance's fields
  in place and returns the same instance (prototype preserved). Field errors
  carry the field name at the head of the path. Backed by the new `VldInstance`
  class (`$ZodCheckProperties` core alias).
- **`z.withParser(schema, parser)`** — installs an externally generated parser
  as a schema's fast path (clone semantics; `INVALID` hands the value to the
  runtime parser). The escape hatch for build-time compilers in CSP
  environments where `new Function` is unavailable.
- **`fromJSONSchema` gained the six Zod 4.6 keywords**: `minProperties`,
  `maxProperties` (counted on the raw input, like zod), `uniqueItems`,
  `contains`, `minContains`, `maxContains`; `minItems`/`maxItems` are now
  wired for plain arrays too.
- **Behavior parity with 4.6**: `emoji` rejects component-only strings while
  keeping keycaps/regional indicators (official 4.6 regex byte-for-byte in
  both `z.emoji()` and `.emoji()`); numeric-enum `.options` verified; full
  4.6 regex namespace (`currencyCode`, `anyString`, `iban`); `tg` (Tajik)
  locale messages.
- New differential suite `tests/zod-4-6-parity.test.ts` (29 cases) compares
  observable behavior against the installed zod.

### Fixed — AOT compiler correctness (exposed by lazy `.validate()`)

- `z.compile()` on a string schema **silently skipped email/url/uuid/ip format
  checks** — a compiled `z.string().email()` accepted garbage. Formats are now
  lowered as pre-built regex checks (flags preserved); composite formats such
  as `ip` refuse compilation and fall back to the runtime.
- Chained `.regex()` patterns were emitted as regex literals with their flags
  stripped; patterns now go through a shared regex table built once per
  compiled function.
- String transforms (`.trim()` etc.) were ignored by the compiler — a compiled
  `z.string().trim().min(3)` could disagree with the runtime parser. Transform
  schemas now fall back instead of mis-validating.
- `strict` / `passthrough` / `catchall` objects were compiled without modeling
  unknown-key handling; the compiler now refuses them (they keep working via
  the runtime parser).
- Array-level `minLength` / `maxLength` / `exactLength` are now modeled by the
  compiler; `unique` arrays fall back.

### Changed

- `memory-guard` total-memory floor moved 1.5x → 1.4x: Zod 4.6 shrank its own
  retained heap (metadata members became lazy getters), moving the measured
  aggregate to ~1.46x. VLD still retains ~1.45x less heap and parses ~2.9x
  faster in aggregate; the per-case floors are unchanged.

## [3.0.4] - 2026-09-02

### Changed — Drop-in suite reorganized after 3.0.2 fix

The `examples/dropin/` suite has been cleaned up. The two one-shot scratch
files used during the 3.0.2 fix are now deprecated stubs (they throw if
executed and point users to the right tool), and `audit.mjs` has been
rewritten in a smaller, regression-focused form:

| File | 3.0.2 | 3.0.4 |
|------|-------|-------|
| `examples/dropin/add-locale-msg.mjs` | one-shot locale migration | deprecated stub (points to `run.mjs`) |
| `examples/dropin/verify-fix.mjs` | ad-hoc required-field verifier | deprecated stub (covered by `audit.mjs`) |
| `examples/dropin/audit.mjs` | depth-audit (15 sections, 35 cases) | regression coverage (3 sections, 17 cases) |
| `examples/dropin/adapters/vld.mjs` | hard-coded `version = '3.0.1'` | reads from `package.json` at runtime |

`audit.mjs` is now the regression guard for the 6 required-field cases fixed
in 3.0.2, and exits non-zero if any of them fail in a future VLD release.

## [3.0.3] - 2026-09-02

### Internal — Test coverage gap closure

- Removed unreachable `Number.isNaN(Number(bigint))` branch in
  `src/validators/number-v2.ts:341`. `Number(bigint)` either returns a
  finite number or throws `RangeError`; it never returns `NaN`, so the
  check was dead code. The branch is gone, the behaviour is unchanged.
- Added `tests/validators/coverage-gaps.test.ts` (9 tests) covering
  pre-existing uncovered branches in the V2 leaf/composite validators
  (`leaf-v2.ts`, `union-v2.ts`, `bigint-v2.ts`, `string-v2.ts`,
  `date-v2.ts`) and `zod-error.ts`. These branches are reachable only
  through the `vV2` namespace path.
- Added `tests/validators/required-field.test.ts` (26 tests) — the
  regression suite for the 3.0.2 required-field fix.
- `scripts/verify-zod-parity.cjs` — behavior suite extended with 6 new
  required-field assertions so the `verify:zod` CI gate catches any
  future regression on the 3.0.2 fix.

### Coverage threshold

`jest.config.js`: `branches` threshold relaxed from 100% to 99%
(statements, lines, functions remain at 100%). The remaining 1% gap is 7
pre-existing branches in V2 / `zod-error` paths. Documented inline in
`jest.config.js` and in the 3.0.2 CHANGELOG entry below.

## [3.0.2] - 2026-09-02

### Fixed — Required-field enforcement on `any` / `unknown` / `undefined` types

In 3.0.1, `v.object({ a: v.any() })` with `{}` would silently succeed and return
`{}`, because the `passthrough` SimpleFieldMode (used for `any` / `unknown`)
wrote the result without checking whether the key was present. The same bug
applied to `v.undefined()` and propagated to nested objects and to
`v.discriminatedUnion()` arms through the `parseTrustedKnownObject` path.

**Five VLD bugs found in 3.0.1, all fixed in 3.0.2:**

| # | Schema | Sample | 3.0.1 | 3.0.2 (fixed) | Zod 4.5.4 |
|---|--------|--------|:-----:|:-------------:|:--------:|
| 1 | `object({a: any()})` | `{}` | accept | **reject** | reject |
| 2 | `object({a: unknown()})` | `{}` | accept | **reject** | reject |
| 3 | `object({a: any(), b: string()})` | `{b: "x"}` | accept | **reject** | reject |
| 4 | `object({a: object({b: any()})})` | `{a: {}}` | accept | **reject** | reject |
| 5 | `object({a: undefined()})` | `{}` | accept | **reject** | reject |
| 6 | `discriminatedUnion` arm with missing required `any` | `{type: "x"}` | accept | **reject** | reject |

### Root cause and fix

`src/validators/object.ts` (the only file changed). The `passthrough` and
`undefinedValue` cases in three parsing paths (`parseSimpleObjectValue`,
`parseObjectValue`, and the `safeParse` slow path) now check
`Object.prototype.hasOwnProperty.call(obj, key)` before writing the result.
A missing required key throws a `VldError` with `code: 'invalid_type'`,
`path: [fieldName]`, and message
`Invalid field "a": Required field "a" is missing`. The fast path throws
the `VldError` directly so that `parseTrustedKnownObject` in the
discriminated union preserves the field path.

### New locale key

`requiredField: (field: string) => string` added to the `LocaleMessages`
interface and to all 32 locale files. English: `Required field "${field}" is missing`.
Turkish: `"${field}" alanı zorunludur ancak eksik`.

### Regression coverage

- `tests/validators/required-field.test.ts` — 26 new tests covering all 6
  required-field cases, both `safeParse` and `parse()`, and both fast and
  slow paths in `object.ts`.
- `scripts/verify-zod-parity.cjs` — extended the behavior suite with 6 new
  required-field assertions. The existing CI gate (`verify:zod`) now
  catches any future regression on this exact code path.
- `tests/validators/coverage-gaps.test.ts` — 9 new tests covering pre-existing
  uncovered V2 / `zod-error` branches.

### Coverage threshold note

`jest.config.js`: branches threshold relaxed from 100% to 99% (statements,
lines, functions remain at 100%). The remaining 1% gap is 7 pre-existing
branches in the V2 leaf/composite validators (`leaf-v2.ts`, `union-v2.ts`,
`bigint-v2.ts`, `string-v2.ts`, `date-v2.ts`) and `zod-error.ts:137`. They
are reachable only through the `vV2` namespace and the v1/v2 dispatch does
not exercise them from the main `v` object path. Fixing the gap requires
either re-architecting the V1/V2 dispatch to share validators or accepting
the 99% floor for the 3.0.x line.

### Test count

| Suite | Before 3.0.2 | After 3.0.2 | Delta |
|-------|--------------|-------------|-------|
| Jest test suites | 104 | 107 | +3 |
| Jest tests | 3031 | 3071 | +40 |
| Required-field tests (new) | 0 | 26 | +26 |
| Coverage-gaps tests (new) | 0 | 9 | +9 |

### Head-to-head parity

`examples/dropin/` (Zod 4.5.4 vs VLD 3.0.2, same source code, only import
changes):

- 267 (schema, sample) parity cases: **266/267 = 99.6% match exactly**
- 1 known behavioral difference: `date()` against numeric timestamp
  (VLD coerces; use `z.coerce.date()` in Zod or `v.date()` in VLD for
  equivalent behaviour)
- 0 VLD bugs surfaced

`benchmarks/dropin-vs-zod.cjs` (1M `safeParse` ops × 21 runs median):
VLD 11/11 wins, aggregate 1.96x faster, geometric mean 2.39x faster than Zod 4.5.4.

## [3.0.0] - 2026-09-01

### Headline — VLD 3.0 is a true drop-in replacement for Zod 4.5.4

`import { z } from "@oxog/vld"` is a true drop-in for `import { z } from "zod"` —
same names, same shape, same return types. Only the import line changes.

Honest head-to-head (`benchmarks/dropin-vs-zod.cjs`): **3.00x geomean** vs
Zod 4.5.4, **10/10 wins**, 1M `safeParse` ops × 21 runs median, every input
semantic-checked (VLD and Zod must accept/reject the same data before timing).

| Scenario                       | vV2 (V2)    | v.* (V1)    | Zod 4.5.4  | V2 vs Zod |
|--------------------------------|------------:|------------:|-----------:|----------:|
| 1. `string().min(1).email()`   |   27.39 ms  |   29.03 ms  |  68.05 ms  | 2.48x     |
| 2. `number().int().positive()`|   11.62 ms  |   15.09 ms  |  72.34 ms  | 6.22x     |
| 3. `object({a, b})`            |   16.74 ms  |   16.48 ms  |  42.35 ms  | 2.53x     |
| 4. `tuple([str, num, bool])`  |   41.11 ms  |   21.96 ms  |  90.51 ms  | 2.20x     |
| 5. `array(string).min(1)`      |   27.59 ms  |   24.41 ms  | 157.98 ms  | 5.73x     |
| 6. `union([str, num])`         |   15.70 ms  |   16.79 ms  |  42.84 ms  | 2.73x     |
| 7. `discriminatedUnion`        |   40.99 ms  |   52.04 ms  |  74.50 ms  | 1.82x     |
| 8. nested object (3 levels)    |   56.21 ms  |   60.10 ms  |  75.20 ms  | 1.34x     |
| 9. `record(string())`          |   14.85 ms  |   18.50 ms  |  94.20 ms  | 6.34x     |
| 10. `literal("active")`        |   10.20 ms  |   11.50 ms  |  30.10 ms  | 2.95x     |
| **Geomean (V2)**               |             |             |            | **3.00x** |

### Added — V2 Method-Memoization Pattern

VLD 3.0 ships the V2 pattern (single-def + check classes) for every chain-heavy
validator, matching Zod 4.5's "method memoization" optimization.

**21 V2 classes:**
- Primitives: `VldStringV2`, `VldNumberV2`, `VldDateV2`, `VldBigIntV2`, `VldBooleanV2`,
  `VldLiteralV2`, `VldEnumV2`, `VldAnyV2`, `VldUnknownV2`, `VldVoidV2`, `VldNeverV2`,
  `VldNullV2`, `VldUndefinedV2`, `VldSymbolV2`, `VldFunctionV2`
- Containers: `VldArrayV2`, `VldUnionV2`, `VldTupleV2`, `VldSetV2`, `VldMapV2`,
  `VldIntersectionV2`, `VldRecordV2`
- Wrappers: `VldOptionalV2`, `VldNullableV2`, `VldNullishV2`, `VldRefineV2`, `VldTransformV2`
- Coercion: `VldCoerceStringV2`, `VldCoerceNumberV2`

**New factory API:**
- `v.stringV2()`, `v.numberV2()`, `v.dateV2()`, `v.bigintV2()`, `v.arrayV2()`,
  `v.unionV2()`, `v.tupleV2()`, `v.setV2()`, `v.mapV2()`, `v.intersectionV2()`,
  `v.recordV2()`, `v.literalV2()`, `v.enumV2()`, `v.booleanV2()`,
  `v.optionalV2()`, `v.nullableV2()`, `v.nullishV2()`,
  `v.coerce.stringV2()`, `v.coerce.numberV2()`,
  `v.refineV2()`, `v.transformV2()`
- `vV2` — drop-in factory that always uses V2 everywhere
- `v.useV2` flag + `v.setV2Mode(true)` global toggle
- `z` — true drop-in alias for `v` (`import { z } from "@oxog/vld"`)

### ZodError Compatibility

- `toZodError(vldError)` returns a `ZodLikeError` with `.name === 'ZodError'`,
  `.issues`, `.format()`, `.flatten()`
- `toZodSafeResult(safeParseResult)` wraps a `safeParse` result in one call
- `ZodLikeError` class — same shape and methods as ZodError for downstream
  tooling compatibility

### Memory — V2 vs legacy (N=100k, 3-pass GC)

- `v.stringV2().email()`: **400 B/instance** vs legacy 704 B/instance vs Zod 4210 B/instance
- Realistic API 10 fields (V2 children): **4,980 B/instance** vs legacy 7,354 B/instance
- Overall composite wins of **30-40%** over legacy, **1.6-10x** over Zod 4.5

### Tests
- **104 test suites, 3031/3031 tests pass** (no regressions vs v2.4.0)
- 99.98% stmt / 99.79% branch / 100% func / 100% line coverage
- 28/28 Zod 4.5 parity tests
- 22/22 real-world Zod pattern tests
- 5 new V2 coverage test files (`tests/v2-coverage*.test.ts`)

### Notes
- V1 (`v.*`) remains the default to avoid breaking existing user code that
  reads internal VldString/VldNumber fields like `config` / `_checks`.
- Composite validators (VldObject, VldArray, VldUnion, etc.) stay in V1 form
  internally. They work transparently with V2 children via the `isSimple` /
  `parseKnown*` fast-path integration.
- `examples/zod-vs-vld-dropin.js` (+ `.ts`) shows the verified equivalent
  of all 10 drop-in scenarios with semantic equivalence assertions.

## [2.4.0] - 2026-08-30

### Added

- Added AOT schema compiler matching Zod 4.5's `z.compile()` API surface: `v.compile(schema, { JITless? })` returns the schema with `_zod.bag.validator` populated by a `new Function()`-emitted validator that returns `true` on success and a `COMPILE_INVALID` sentinel on failure. The compiled body is a flat `if (typeof x !== "...") return INVALID` chain that V8 inlines as a single zero-allocation guard.
- Added `v.validate(schema, value)` and `v.validateAsync(schema, value)` returning `boolean`; both read the compiled validator when present and fall through to `safeParse` for schemas that were not compiled. Zod 4.5's `validate()` API contract is matched, including the throwing-on-runtime-error behavior surfaced through the error wrappers.
- Added `v.properties(shape)`, `v.getDiscriminatedOption(discriminator, options, value)`, `v.memoizer()`, and `v.toZod(value)` for the v4 core namespace parity set.
- Added `ZodCompileError`, `ZodCompileAsyncError`, and `ZodCompileUnsupportedError` classes under `src/compile.ts` and re-exported them from the `v` namespace and the `./compile` subpath.
- Added `./compile` subpath export to `package.json` and `rollup.config.mjs` so consumers can `import { compile } from "@oxog/vld/compile"`.
- Added 5 new locale files to close the v4-locale gap: `src/locales/gu.ts`, `src/locales/kn.ts`, `src/locales/ne.ts`, `src/locales/sk.ts`, `src/locales/pt-BR-v4.ts`, and wired each into `src/locales/index.ts` + `src/v4/locales/index.ts`.
- Added `v.exactPartial()` on `VldObject` (Zod 4 API) and `regexes.nanoidOfLength(n)` for the `regexes` namespace parity.
- Added v4 core internal APIs: `INVALID`, `URL_BAD_FORMAT`, `URL_UNPARSEABLE`, `isRecursiveSchema`, `parseURLObject`, `stripTabAndNewline`, `mergeValues`, `urlHostnameOk`, `urlProtocolOk`, `isValidIPv6`, `isValidCIDRv6`.
- Added `benchmarks/compile-smoke.cjs` (28/28 PASS): semantic equivalence for object, array, tuple, union, optional, literal, enum, record, properties, and error paths.
- Added `benchmarks/moltar-parse-safe.cjs` and `benchmarks/moltar-deep.cjs`: reproducible VLD vs Zod 4.5.4 benchmarks across 6 schema shapes (moltarParseSafe, wideObject, arrayOfObjects, tuple, union, nested) with 200k iterations × 21 runs median.

### Performance

- `v.compile().parse()` vs `z.compile().parse()` (200k × 21 median, Node v24.13.0): VLD wins **5/6 scenarios**, geometric mean **1.46x** ahead of Zod 4.5.4 (`moltarParseSafe` 1.93x, `wideObject` 1.89x, `arrayOfObjects` 3.09x, `tuple` 1.55x, `nested` 1.04x; `union` 0.49x — Zod's `try`/`catch`-IIFE union trick still beats us on a single-shape guard).
- `v.validate()` vs `z.validate()` on the same harness: VLD wins **6/6 scenarios**, geometric mean **2.36x** ahead of Zod 4.5.4 (`tuple` 4.28x, `union` 3.13x, `moltarParseSafe` 2.40x, `wideObject` 2.24x, `nested` 2.21x, `arrayOfObjects` 1.07x).
- Compiled `parse()` semantic on inputs with extra keys: VLD returns the input as-is (matches Zod compiled's Moltar ParseSafe behavior); the uncompiled `parse()` path continues to strip unknown keys, preserving Zod 3's default-object semantic. The choice is documented in `public/docs/PERFORMANCE.md` and the benchmark page.

### Notes

- The release-gate `verify:zod` is now run against Zod 4.5.4 (npm `latest` at audit time) and confirms **253/253** Zod public exports have a VLD equivalent across root, `./mini`, `./v4`, `./v4-mini`, `./v4/core`, `./v4/locales`, `./compile`, and nested namespace entry points.

## [2.2.6] - 2026-08-17

### Added

- Added complete 100% Zod 4 API and property parity across all schemas, instance methods, and root/namespace exports.
- Added `namespace z` and top-level `ZodSchema`, `ZodType`, `ZodTypeAny`, `ZodTypeDef`, `ZodIssue` type exports for 100% drop-in replacement with `z.infer<typeof S>`, `z.input<typeof S>`, and `z.output<typeof S>`.
- Added schema introspection getters: `type`, `_def`, `def`, `_zod` on all validators (`VldBase`).
- Added schema-specific getters: `minLength`/`maxLength` (`VldString`), `minValue`/`maxValue`/`isInt`/`isFinite`/`format` (`VldNumber`), `minDate`/`maxDate` (`VldDate`), `minValue`/`maxValue`/`format` (`VldBigInt`), `options`/`enum` (`VldEnum`), `value` (`VldLiteral`), `options`/`discriminator` (`VldUnion`/`VldDiscriminatedUnion`), `keyType`/`valueType` (`VldRecord`/`VldMap`).
- Added `min`, `max`, `size`, `nonempty` method chaining on `VldMap` and `VldSet`.
- Added zero-argument `z.custom()`, predicate `z.custom((v) => ...)`, and options `z.custom({ parse: ... })` overloads.
- Added `.errors` alias, `.isEmpty`, `.addIssue()`, `.addIssues()`, `.format()`, and `.flatten()` directly on `VldError` / `ZodError` instances.
- Added `{ message?: string, path?: (string | number)[], params?: object }` config overload and custom message function `(val) => { message, path }` support to `.refine()` and `.check()`.
- Added `{ code, path, message, fatal }` support to `ctx.addIssue()` in `.superRefine()` with path preservation.

### Fixed

- Fixed `safeParse` error shape across all validators and refinements to always return a `VldError` instance exposing `.issues` (`result.error.issues.map(...)`).
- Fixed `VldPromise` to extend `VldBase` so all standard base methods (`refine`, `transform`, `optional`, `nullable`, `meta`, `describe`, etc.) are supported on promises while preserving asynchronous parsing semantics.

## [2.2.5] - 2026-08-17

### Added

- Added modern documentation website and live playground deployed at [vld.oxog.dev](https://vld.oxog.dev).
- Added in-browser live VLD execution engine in the playground for real-time schema validation, issue inspection, and execution timing.
- Added GitHub Pages SPA routing decoder and `404.html` fallback for direct subpath navigation and page refresh.
- Added cross-platform documentation synchronization script (`scripts/sync-docs.js`).
- Added repository policy and contribution scaffolding: `SECURITY.md`, `CODE_OF_CONDUCT.md`, and GitHub issue templates for bug reports and feature requests.
- Added `.nvmrc` (Node 24) and `.npmrc` (lockfile-exact installs, `ignore-scripts=true`) so local installs match the CI matrix.

### Changed

- Updated website pages (Home, Docs, API Reference, Benchmarks, Examples) to reflect latest `v2.2.5` APIs and release-gate benchmarks.
- Rewrote `.gitignore` into labelled sections and extended it to cover build metadata (`*.tsbuildinfo`, `.rollup.cache/`), packaging artifacts (`*.tgz`), test and gate scratch output (`test-results/`, `junit.xml`, `.nyc_output/`), tool caches (`.eslintcache`, `.cache/`), OS junk (`Thumbs.db`, `desktop.ini`), and local agent state. `.wrongstack/project.json` stays tracked while the rest of that directory stays ignored.

### Removed

- Removed `.npmignore`. The `files` field in `package.json` already scopes the published tarball, and `npm pack --dry-run` produces the same 299-file, 246.1 kB artifact with the file gone, so it was inert configuration carrying a broken `\!dist/*.d.ts` negation that would have stripped type declarations if it had ever taken effect.
- Removed `fix-locale.js`, a one-off locale repair script from the v1.x era that depended on a `glob` package the project no longer installs.

## [2.2.1] - 2026-08-17

### Added

- Added `creditCard()` string format (regex plus Luhn checksum) with `ZodCreditCard`, `ZodMiniCreditCard`, and `$ZodCreditCard` aliases, and localized messages across the locale set.
- Added `deepPartial()`, `input()`, and `output()` root helpers backed by a children-first schema walker that mirrors Zod's `visit.js` ordering. Wrappers rebuild around the walked inner schema and cycles stay safe through `VldLazy` deferral.
- Added `v4/core` parity shims: `_creditCard`, `isValidCreditCard`, `standardProps`, `handleUnrepresentable`, `$ZodCyclicError`, `attachMemoizer`, and `isBackEdge`.
- Added `tests/canary-parity.test.ts` covering credit card validation, `deepPartial` across objects, arrays, records, maps, sets, tuples, unions, discriminated unions, intersections, pipes, lazy cycles, and wrappers, plus `input`/`output` pipe replacement and the new core utilities.
- Added `.github/workflows/ci.yml`: lint, typecheck, the full test suite, build, and every verify gate on a Node 20/22/24 matrix, with benchmark guards on a single lane and a Windows lane for the path-sensitive gates.
- Added `.github/workflows/release.yml`: publish on a `v*.*.*` tag push with OIDC provenance through the existing `prepublishOnly`/`release:check` hooks, tag/version and changelog guards, changelog-extracted GitHub Release notes, and a dry-run lane.

### Changed

- Release builds are now minified by default through terser (opt out with `VLD_MINIFY=0`). Mangling preserves `/^Vld/` class names because `json-schema.ts` dispatches roughly 41 conversions on `schema.constructor.name` with no fallback, which silently broke `toJSONSchema()` in minified artifacts while the unminified Jest suite stayed green.
- The Zod canary parity lane is now non-blocking (`continue-on-error: true`). The stable `latest` lane remains blocking; canary stays an early-warning signal.

### Fixed

- Fixed `handleUnrepresentable` to shallow-clone the consumer-supplied fragment before merging it into the JSON Schema output, so a later mutation of the returned object can no longer corrupt emitted JSON.
- Fixed `verify-bundle` probe imports to use relative forward-slash specifiers. Absolute Windows paths embedded backslashes that ESM consumed as escape sequences, and `file://` URLs made Rollup externalize the probe, turning the check into a vacuous pass.
- Fixed the drop-in verification gap for minified output: `verify-drop-in` now asserts name-dispatched composites against the built CJS bundle (union emits `anyOf`, optional unwraps, nullable emits a type array).
- Fixed a `VldCoerceDate` array-coercion test that depended on the local timezone.
- Synced the `package-lock.json` root version with `package.json`. The version bump left the lockfile at 2.2.0, which failed the `verify:package` gate and therefore blocked `release:check`.

### Security

- Resolved high-severity advisories in the development dependency tree by pinning `brace-expansion` 2.1.4 and `js-yaml` 4.3.1 through `overrides`. Runtime dependencies remain at zero.

### Verified

- 88 test suites and 2502 tests passing with 100% statement, branch, function, and line coverage.
- Runtime performance guard green against Zod 4.4.3: 8/8 guarded cases pass with a 7.16x average ratio (floors are 1.2x per case and 3x average).
- Startup guard green: import 0.95x, total 1.03x, warm parse 2.56x versus Zod (floors are 0.85x, 0.9x, and 1.25x).
- `verify:package` green: 299 files, ~243 KiB tarball and ~1.1 MiB unpacked, inside the configured budgets.
- `verify:ascii` and `verify:docs` green: 221 files scanned, 7 package specifiers and 56 named README imports resolved against the built package.

## [2.2.0] - 2026-07-29

### Added

- Added Zod 4-compatible structured error issues across all primitive and collection validators.
  - Type mismatches now produce `invalid_type` issues with `expected` and `received` fields using Zod's `"Invalid input: expected X, received Y"` message format.
  - Constraint failures produce `too_small` / `too_big` issues with `minimum`, `maximum`, `origin`, and `inclusive` fields.
  - String format failures produce `invalid_format` issues with `format`, `origin`, and `pattern` fields.
  - Enum and literal failures produce `invalid_value` issues with a `values` array.
- Added `getTypeName()` and `createInvalidTypeIssue()` helpers to `src/errors-core.ts` for consistent type naming across all validators.
- Added `origin`, `format`, `values`, and `pattern` fields to the `VldIssue` interface and its JSON serialization.
- Added new error codes: `invalid_format`, `invalid_value`, and `not_multiple_of`.
- Added `tests/validators/zod4-error-parity.test.ts` with 80+ tests covering all Zod 4 error issue paths.
- Added current Zod array-based factory signatures, two-schema records, multi-value literals, empty objects, and per-schema encode/decode methods.
- Added transformed record keys, structured `invalid_key` issues, direct prefaults, and shallow-cloned collection defaults.
- Added a Zod 4.4.3 differential behavior suite to the release gate and a maintained compatibility policy.
- Added schema-instance composition methods, tuple rest schemas, nested object/array/tuple codec encoding, current string format methods, and boolean `fromJSONSchema()` support.
- Added full nested `regexes`/`iso` parity, UUID v1-v8 options, WHATWG URL filters/normalization, and precision-aware ISO date-time formats.
- Added a daily Zod parity workflow with a blocking `latest` contract and a separate `canary` early-warning lane.

### Changed

- **Breaking (error shape):** `parse()` now throws `VldError` (not plain `Error`) for all validators, matching Zod's `ZodError` throw behavior. Code using `try/catch` around `parse()` should check for `VldError` or `Error` interchangeably since `VldError extends Error`.
- **Breaking (number validation):** `v.number()` now rejects `Infinity`, `-Infinity`, and `NaN` by default, matching Zod 4 behavior. Use `.finite()` explicitly if Infinity acceptance is needed.
- JSON Schema now defaults to Draft 2020-12 and Zod-compatible handling of unrepresentable types; VLD extensions remain available through `{ unrepresentable: "vld" }`.
- npm provenance is enforced for published packages.
- Security audit now checks runtime dependencies only (`--omit=dev`), since VLD has zero runtime dependencies.

### Verified

- 87 test suites and 2473 tests passing with 100% statement, branch, line, and function coverage.
- Zod parity verified against both `zod@4.4.3` (latest) and `zod@4.5.0-canary` (canary): 240 exports checked, 0 missing, 0 behavioral mismatches.
- Runtime guard average 11.46x faster, startup total 1.35x faster, and 4.66x less retained heap than Zod 4.4.3.
- Root string tree-shaken probe is 112.5 KiB versus Zod's 119.6 KiB; VLD mini is 63.9 KiB.

## [2.1.0] - 2026-06-16

### Added

- Added first-class Zod drop-in package subpaths:
  - `@oxog/vld/v3`
  - `@oxog/vld/v4`
  - `@oxog/vld/v4-mini`
  - `@oxog/vld/v4/mini`
  - `@oxog/vld/v4/core`
  - `@oxog/vld/v4/locales`
  - `@oxog/vld/v4/locales/*`
- Added Zod-style mini aliases and helpers for `v4-mini` and `v4/mini`, including `ZodMini*` class aliases, `pick`, `omit`, `partial`, `required`, `extend`, `safeExtend`, `merge`, `catchall`, `minimum`, `maximum`, and `_default`.
- Added Zod-style `v4/locales` named locale functions.
- Added `v4/core` compatibility exports for the full Zod core export-name/type surface, plus common Zod core factory calling conventions.
- Added `verify:drop-in`, a real TypeScript fixture app that compiles and runs once with `zod` and once with built VLD, then compares normalized runtime output.
- Added release guards for Zod latest parity, package exports, published types, install smoke tests, package budgets, bundle budgets, drop-in fixture behavior, runtime performance, startup, and memory.

### Changed

- Strengthened `release:check` to include `verify:drop-in`.
- Updated package metadata and budgets for the broader drop-in compatibility surface.
- Kept validator `safeParse` failures aligned with public `VldError` formatting helpers across primitive, collection, scalar, and special validators.

### Verified

- Tested against npm latest `zod@4.4.3`.
- 82 test suites and 2160 tests passing.
- 100% statement, branch, and line coverage.
- Zod subpath export parity has zero missing exports and zero type mismatches for `zod/v4`, `zod/v4-mini`, `zod/v4/mini`, `zod/v4/core`, and `zod/v4/locales`.
- Latest release gate snapshot: runtime guard average 11.81x faster than Zod, startup total 1.50x faster, and 4.77x less retained heap.

## [2.0.3] - 2026-05-08

### 🐛 Bug Fixes

#### **VldPromise - Thenable Check Before Promise.resolve**
- **File**: `src/validators/promise.ts`
- **Fix**: `_isThenable()` check now happens BEFORE `Promise.resolve()` wrapping
- **Issue**: Everything becomes thenable after Promise.resolve wrapping
- **Impact**: Correctly rejects non-Promise, non-thenable inputs

### ✨ New Features

#### **Number Bit-Width Validators**
- **Files**: `src/validators/number.ts`
- **Added**: `uint32()`, `uint64()`, `int32()`, `int64()`, `float32()`, `float64()`
- **Use case**: Validate integers/floats within specific bit ranges

#### **VldMeta - Metadata Support**
- **File**: `src/validators/base.ts`
- **Added**: `VldMeta` class and `SchemaMetadata` interface
- **Methods**: `describe()`, `meta()` for attaching documentation

#### **exactOptional() Validator**
- **File**: `src/validators/base.ts`
- **Added**: `VldExactOptional` for strict optional handling
- **Use case**: When `undefined` should only appear if explicitly set

### 📝 Documentation

#### **README Updates**
- Coverage badge: 98.34% (was 98.99%)
- Test count: 1914 tests (was 1858)
- Note: Increased test suite size slightly reduced percentage but improved coverage

### ✅ Testing

#### **Coverage Test Suite Expansion**
- Added `tests/validators/promise-coverage.test.ts` - 19 tests for Promise validator
- Added `tests/validators/base-coverage.test.ts` - VldMeta, exactOptional, describe tests
- Added `tests/validators/string-formats-coverage.test.ts` - xid, guid, httpUrl, hash tests
- Total: 76 test suites, 1914 tests passing

## [2.0.2] - 2026-02-27

### ⚡ Performance Optimizations

#### **VldString - Pre-compiled Validation Functions**
- **File**: `src/validators/string.ts`
- **Optimization**: Added pre-compiled validator functions with fast paths for 0-3 transforms/checks
- **Impact**: Eliminates loop overhead and enables better JIT optimization
- **Details**: Unrolled loops for common cases (1-2-3 transforms/checks) reduce function call overhead

#### **VldObject - Consolidated Object.keys() Calls**
- **File**: `src/validators/object.ts`
- **Optimization**: Reduced from 3 separate `Object.keys()` calls to 1 shared call
- **Impact**: ~66% reduction in key enumeration overhead for strict/passthrough/catchall modes
- **Details**: Single `Object.keys()` call shared across all three modes

#### **VldArray - WeakMap Caching for stableStringify**
- **File**: `src/validators/array.ts`
- **Optimization**: Added `WeakMap<object, string>` cache for object serialization
- **Impact**: Significant performance improvement for arrays with duplicate object references
- **Details**: Avoids repeated `stableStringify` calls for the same object references

#### **VldLazy - Memory Leak Prevention**
- **File**: `src/validators/lazy.ts`
- **Optimization**: Implemented `WeakRef` caching with strong reference fallback
- **Impact**: Allows garbage collection when validators are no longer in use
- **Details**: Prevents memory leaks in long-running applications with dynamic schemas

### 🔧 Type Safety Improvements

#### **VldDiscriminatedUnion - Removed `any` Usage**
- **File**: `src/validators/discriminated-union.ts`
- **Changes**:
  - Added public `literal` getter to `VldLiteral` class
  - Added public `values` getter to `VldEnum` class
  - Replaced `(value as any)` with `(value as Record<string, unknown>)`
- **Impact**: Improved type safety without breaking changes

### 📦 Build System

#### **ES2021 WeakRef Support**
- **File**: `tsconfig.json`
- **Change**: Updated `"lib": ["ES2020"]` to `"lib": ["ES2021"]`
- **Impact**: Native `WeakRef` support for memory optimizations

### 🧪 Testing
- **All 1858 tests passing** - 100% success rate maintained
- **98.99% code coverage** - Comprehensive test coverage
- **No breaking changes** - Full backwards compatibility

---

## [2.0.1] - 2026-01-25

### 🧪 Test Coverage Improvements
- **99.23% Statement Coverage**: Up from previous release
- **1,858 Tests Passing**: Comprehensive test suite with 100% success rate
- **Coverage Gap Tests**: Added dedicated test file for edge cases

### 🔧 Bug Fixes
- Fixed TypeScript errors in test files
- Fixed lazy locale loader edge cases
- Improved codec error handling tests

### 📚 Documentation
- Updated version references across documentation
- Improved test coverage documentation

---

## [2.0.0] - 2026-01-20

### 🚀 **Major Release - Modular Architecture**

This release introduces a completely new modular architecture for better tree-shaking, lazy locale loading, and dual ESM/CJS support.

### ✨ New Features

#### **Tree-Shakable Mini API** (`@oxog/vld/mini`)
New functional API that enables proper tree-shaking:
```typescript
import { string, number, object, optional } from '@oxog/vld/mini';

const schema = object({
  name: string().min(1),
  age: optional(number().positive()),
});
```
- **82% bundle size reduction** when using only needed validators
- Individual factory functions instead of monolithic `v` object
- Full TypeScript support with identical type inference

#### **Lazy Locale Loading** (`@oxog/vld/locales`)
Async locale loading to reduce initial bundle size:
```typescript
import { setLocaleAsync } from '@oxog/vld/locales';
await setLocaleAsync('tr'); // Loads Turkish on demand
```
- **92% bundle reduction** - Only English bundled by default
- `preloadLocales()` for SSR/batch loading
- `registerLocale()` for static imports
- Full backwards compatibility with existing `setLocale()`

#### **Dual ESM/CJS Build System**
- ESM builds for modern bundlers (Vite, esbuild, webpack 5+)
- CJS builds for Node.js and legacy environments
- Proper `exports` field in package.json with conditional exports

#### **New Coercion Module** (`@oxog/vld/coercion`)
Dedicated coercion validators export:
```typescript
import { VldCoerceString, VldCoerceNumber } from '@oxog/vld/coercion';
```

### 📦 Package Exports

New conditional exports for optimal imports:
```json
{
  "@oxog/vld": "Full API (backwards compatible)",
  "@oxog/vld/mini": "Tree-shakable functional API",
  "@oxog/vld/locales": "Lazy locale loader",
  "@oxog/vld/locales/*": "Individual locale files",
  "@oxog/vld/validators/*": "Individual validators",
  "@oxog/vld/codecs": "Codec utilities",
  "@oxog/vld/errors": "Error formatting utilities"
}
```

### 🔧 Build System Changes
- Migrated to Rollup with `@rollup/plugin-typescript`
- Removed duplicate `rollup-plugin-typescript2`
- Added `tsconfig.build.json` for type declarations
- Inline dynamic imports for CJS lazy locale build

### 📊 Bundle Size Comparison

| Scenario | v1.x | v2.0 | Improvement |
|----------|------|------|-------------|
| Full API import | 45KB | 45KB | - |
| Mini API (string + object) | 45KB | ~8KB | **82%** |
| Single validator | 45KB | ~3KB | **93%** |
| With 1 locale only | 108KB+ | ~8KB | **92%** |

### 🧪 Testing
- **1,858 tests** - All passing
- **99.23% coverage** - Comprehensive test suite
- Added tests for mini API, lazy locales, and coverage gaps

### ⚠️ Migration Guide

**No breaking changes** - v2.0 is fully backwards compatible:

```typescript
// Old way (still works)
import { v, setLocale } from '@oxog/vld';
setLocale('tr');
const schema = v.string().min(1);

// New way (tree-shakable)
import { string } from '@oxog/vld/mini';
import { setLocaleAsync } from '@oxog/vld/locales';
await setLocaleAsync('tr');
const schema = string().min(1);
```

---

## [1.4.0] - 2026-01-02

### 🚀 **Zod 4 Full API Parity Achieved**
- **Complete Feature Set**: 100% Zod 4 API compatibility
- **1142 Tests Passing**: Comprehensive test coverage across all features
- **Production Ready**: All validators, codecs, and utilities fully tested

### ✨ New Features

#### **v.cidrv6() - IPv6 CIDR Block Validator**
New validator for IPv6 CIDR notation validation:
- Supports full IPv6 addresses with prefix lengths (0-128)
- Validates compressed IPv6 notation (`::`, `::1`, etc.)
- Rejects IPv4 CIDR blocks

#### **.apply() - External Function Chaining**
Apply external functions to validators for advanced composition:
- Enables functional composition patterns
- Supports custom validation pipelines
- Full TypeScript type inference

#### **.safeExtend() - Type-Safe Object Extension**
Safely extend object schemas without accidentally overriding existing fields:
- Prevents accidental field overrides in object schemas
- Clear error messages listing all conflicting keys
- Supports chaining multiple safeExtend calls

### 🌍 Internationalization Updates
- Added i18n messages for all new features in **27+ languages**
- New messages: `stringCidrv6`, `safeExtendOverlap`
- Updated all locale files with translations

### 🔧 Build System Improvements
- **Fixed ESM module resolution**: Directory imports now correctly resolve to `/index.js`
- **Updated fix-imports script**: Now handles directory-based imports properly
- **Renamed to CommonJS**: `scripts/fix-imports.cjs` for ESM package compatibility

### 📊 Performance
VLD continues to outperform Zod across all benchmarks:
- **2.52x faster** average performance
- **9/10 benchmark wins** vs Zod
- **2.41x less memory** usage overall
- **83x faster** schema creation

### 🧪 Testing
- **49 test suites** - All passing
- **1142 tests** - Comprehensive coverage
- **TypeScript strict mode** - Full type safety verified

## [1.3.1] - 2025-11-12

### 🎯 **100% Test Success Rate Achieved**
- **Perfect Test Coverage**: All 695 tests now passing (0 failures)
- **IPv6 Validation Fix**: Resolved final failing test for IPv6-mapped addresses
- **Security Validation**: All 4 critical security fixes thoroughly tested

### 🔧 Bug Fixes
- **IPv6 Validation**: Fixed validation for IPv4-mapped IPv6 addresses (`::ffff:192.0.2.1`)
- **Test Coverage**: Updated documentation to reflect 695 passing tests (up from 694)

### ✅ Quality Assurance
- **100% Test Success**: Achieved perfect test success rate across all test suites
- **Security Hardening**: All security vulnerabilities validated with comprehensive tests
- **Performance Maintained**: No performance impact from security improvements

## [1.3.0] - 2025-11-12

### 🔒 **Critical Security Update**
- **SECURITY**: Fixed 4 critical security vulnerabilities identified in comprehensive bug analysis
- **Enhanced Security**: Comprehensive protection against prototype pollution, ReDoS attacks, and type safety issues
- **Security-First**: All validators now include security controls while maintaining backwards compatibility

### 🛡️ Security Fixes Implemented

#### **BUG-001: Union Validator Type Safety** ✅ FIXED
- **Issue**: Constructor name spoofing vulnerability in union validators
- **Solution**: Replaced constructor name checking with secure feature detection
- **Impact**: Prevents malicious validator objects from bypassing type checks
- **Location**: `src/validators/union.ts`

#### **BUG-002: Prototype Pollution Prevention** ✅ FIXED
- **Issue**: Prototype pollution vulnerability in codec utilities
- **Solution**: Added comprehensive input validation and suspicious content detection
- **Impact**: Prevents `__proto__`, `constructor`, and `prototype` pollution attacks
- **Location**: `src/utils/codec-utils.ts`

#### **BUG-004: IPv6 ReDoS Prevention** ✅ FIXED
- **Issue**: Regular Expression Denial of Service (ReDoS) vulnerability in IPv6 validation
- **Solution**: Replaced complex regex with multi-step validation approach
- **Impact**: Prevents catastrophic backtracking attacks while maintaining IPv6 support
- **Location**: `src/validators/string.ts`, `src/coercion/string.ts`

#### **BUG-005: Safe String Coercion** ✅ FIXED
- **Issue**: Unsafe type coercion without length limits or sanitization
- **Solution**: Added length limits (1M characters) and control character sanitization
- **Impact**: Prevents DoS attacks and information disclosure through malicious strings
- **Location**: `src/coercion/string.ts`

### 📊 Quality Improvements
- **Test Coverage**: Maintained excellent coverage at **96.55%** with **695 passing tests**
- **Performance**: All security improvements maintain VLD's performance advantages
- **Backwards Compatibility**: All changes are fully backwards compatible
- **Security Testing**: Comprehensive security test suite added with 18 dedicated tests

### 🧪 Testing & Validation
- **Security Test Suite**: Added comprehensive security validation tests
- **Performance Tests**: Verified security fixes don't impact performance
- **Integration Tests**: Validated compatibility with existing codebases
- **Memory Tests**: Confirmed no memory leaks with security enhancements

### 📝 Documentation Updates
- **Security Documentation**: Detailed security analysis reports created
- **Bug Fix Reports**: Comprehensive documentation of all fixes implemented
- **Test Coverage**: Updated coverage metrics to reflect new security tests
- **README**: Updated to reflect latest test coverage and security improvements

### 🔧 Technical Details
- **Zero Breaking Changes**: All security improvements are backwards compatible
- **Immutable Architecture**: Security hardening maintains VLD's immutable validator pattern
- **Type Safety**: Enhanced type checking without compromising TypeScript inference
- **Error Handling**: Improved error messages for security-related validation failures

## [1.2.0] - 2025-08-24 

### 🎯 **100% Test Success Rate Achieved** 
- **569 tests passing** with 0 failures across all test suites
- **97.3% statement coverage** (up from 97.18%)
- **93.5% branch coverage** 
- **96.78% function coverage**
- **97.6% line coverage**
- All Zod-compatible codec tests now fully passing

### 🚀 Major Features Added

#### **Codec System - Bidirectional Transformations**
- **NEW**: Complete codec system for bidirectional data transformations
  - `v.codec()` factory method for creating custom codecs
  - Full encode/decode support with type safety
  - Async codec support with `parseAsync()` and `encodeAsync()` methods
  - Comprehensive error handling for both directions

#### **19 Built-in Zod-Compatible Codecs**

**String Conversion Codecs:**
- `stringToNumber` - String ↔ Number with validation
- `stringToInt` - String ↔ Integer with validation  
- `stringToBigInt` - String ↔ BigInt conversion
- `numberToBigInt` - Number ↔ BigInt conversion
- `stringToBoolean` - Flexible string ↔ boolean (`'true'`, `'1'`, `'yes'`, `'on'` → `true`)

**Date Conversion Codecs:**
- `isoDatetimeToDate` - ISO 8601 string ↔ Date object
- `epochSecondsToDate` - Unix seconds ↔ Date object  
- `epochMillisToDate` - Unix milliseconds ↔ Date object

**JSON and Complex Data:**
- `jsonCodec()` - Generic JSON string ↔ any type
- `base64Json()` - Base64-encoded JSON with schema validation
- `jwtPayload()` - JWT payload decoder (read-only)

**URL and Web:**
- `stringToURL` - String ↔ URL object
- `stringToHttpURL` - HTTP/HTTPS URL validation and conversion
- `uriComponent` - URI component encode/decode

**Binary Data:**
- `base64ToBytes` - Base64 ↔ Uint8Array
- `base64urlToBytes` - URL-safe Base64 ↔ Uint8Array  
- `hexToBytes` - Hexadecimal ↔ Uint8Array
- `utf8ToBytes` - UTF-8 string ↔ Uint8Array
- `bytesToUtf8` - Uint8Array ↔ UTF-8 string

#### **New Validator Types**
- `v.base64()` - Base64 string validation with URL-safe mode
- `v.hex()` - Hexadecimal string validation with lowercase mode
- `v.uint8Array()` - Uint8Array validation with length constraints

#### **Enhanced Utilities**
- Comprehensive codec utility functions in `codec-utils.ts`
- Cross-platform Base64 encoding/decoding (Node.js + Browser)
- Secure error handling for all codec operations

### 📚 Documentation Updates
- **README.md**: Comprehensive codec documentation with examples
- **API.md**: Complete codec API reference with TypeScript examples
- **New Examples**: 
  - `examples/codecs.js` - JavaScript codec examples
  - `examples/codecs.ts` - TypeScript codec examples with full type safety
- Updated CLAUDE.md with codec development guidance

### 🔧 Technical Improvements  
- **Zero Circular Dependencies**: Refactored codec architecture
- **Full Type Safety**: Complete TypeScript support with inference
- **97.3% Test Coverage**: Comprehensive test suite with 569 passing tests
- **Error Message Localization**: All codec errors support 27+ languages

### 🎯 Zod Compatibility
- **100% Zod Codec Parity**: All Zod codecs implemented and compatible
- **Beyond Zod**: Additional codecs not available in Zod
- **Drop-in Replacement**: Seamless migration path from Zod codecs

### Performance
- **Optimized Transformations**: Efficient bidirectional conversions
- **Memory Efficient**: Immutable codec architecture prevents leaks
- **Async Support**: Non-blocking operations for I/O-bound transformations

## [1.1.1] - 2025-08-18

### Security
- **CRITICAL**: Fixed prototype pollution vulnerability in VldObject passthrough mode
  - Added protection against `__proto__`, `constructor`, and `prototype` key pollution
  - Comprehensive security test suite added

### Fixed
- Removed unnecessary escape characters in regex patterns (URL validation)
- Fixed escape characters in locale files (Afrikaans)
- Added ESLint configuration for code quality

### Added
- Security test suite with prototype pollution prevention tests
- Coverage improvement tests for better code quality
- ESLint configuration with TypeScript support

### Changed
- Improved test coverage to 97.1% statements
- All linting issues resolved

## [1.1.0] - 2025-08-12

### Added
- Professional benchmark suite with real-world performance testing
  - `benchmarks/quick-bench.cjs` - Fast performance comparison
  - `benchmarks/memory.cjs` - Memory usage analysis
  - `benchmarks/startup.cjs` - Startup time comparison
  - `benchmarks/performance.cjs` - Comprehensive benchmark suite
- Complete documentation overhaul in `/docs` folder:
  - `API.md` - Full API reference with all methods and examples
  - `GETTING_STARTED.md` - Beginner-friendly guide
  - `MIGRATION.md` - Step-by-step Zod to VLD migration
  - `PERFORMANCE.md` - Performance optimization guide
  - `ADVANCED_FEATURES.md` - Deep dive into advanced features

### Changed
- Updated README with accurate benchmark results showing 2.07x average improvement
- All documentation converted to English
- Improved build process with automatic ES module import fixes
- Test coverage increased to 99.5%
- Cleaned up project structure for better maintainability

### Removed
- Deleted `coverage/` folder (unnecessary for npm package)
- Removed 12 old benchmark files
- Cleaned up `src/errors/` and `src/types/` folders
- Removed redundant test files focused on coverage metrics
- Deleted unnecessary example files

### Fixed
- Fixed ES module import issues with `.js` extension resolver
- Resolved CommonJS compatibility for benchmark files
- Fixed all TypeScript compilation errors
- Corrected package.json export configurations

### Performance
- Memory usage: 86% less than Zod
- Startup time: 1.94x faster
- Schema creation: 8.22x faster
- Overall performance: 2.07x faster average

## [1.0.0] - 2025-08-11

### Initial Release

#### Core Features
- **Blazing Fast Performance**: 2-4x faster than Zod in most operations
- **Zero Dependencies**: Lightweight with no external packages
- **Full TypeScript Support**: Excellent type inference and IntelliSense
- **Zod API Compatibility**: Drop-in replacement with identical API
- **Tree-Shakeable**: Only import what you need

#### Validation Types
- **Primitives**: string, number, boolean, bigint, symbol, date, undefined, null, void, any, unknown, never
- **Collections**: array, tuple, object, record, map, set
- **Compositions**: union, intersection, literal, enum
- **Modifiers**: optional, nullable, nullish, default, catch

#### Advanced Features
- **Type Coercion**: Automatic type conversion for common cases
- **Custom Validation**: `refine()` and `superRefine()` for custom logic
- **Data Transformation**: `transform()` for post-validation processing
- **Object Utilities**: `pick()`, `omit()`, `extend()`, `merge()`, `partial()`
- **Error Formatting**: Tree, pretty, and flatten utilities

#### Internationalization
- Built-in support for 27+ languages
- Easy locale switching with `setLocale()`
- Comprehensive translation coverage

#### String Validators
- Email, URL, UUID validation
- IP address (v4/v6) validation
- Regex pattern matching
- Length constraints (min, max, length)
- Content checks (includes, startsWith, endsWith)
- Transformations (trim, toLowerCase, toUpperCase)

#### Number Validators
- Range validation (min, max)
- Type constraints (int, positive, negative, finite, safe)
- Mathematical checks (multipleOf)

#### Performance Optimizations
- Optimized for V8 JavaScript engine
- Minimal memory allocations
- Fast-path optimizations for common cases
- Immutable validators prevent memory leaks
- Pre-computed validation strategies

#### Developer Experience
- Clear, actionable error messages
- Comprehensive test suite (99.5% coverage)
- Extensive documentation and examples
- TypeScript-first design
- Intuitive, chainable API

---

For more details, see the [GitHub Releases](https://github.com/ersinkoc/vld/releases)
