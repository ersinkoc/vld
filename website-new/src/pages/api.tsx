import { useState } from 'react'
import { cn } from '@/lib/utils'
import { Search, ChevronDown, ChevronRight, Code2, Box, Layers, Wand2, Globe, FileCode, Binary, Shield, GitBranch, Plug, Activity, Terminal } from 'lucide-react'
import { CodeBlock } from '@/components/ui/code-block'

interface ApiMethod {
  name: string
  description: string
  category: string
  signature?: string
  example?: string
  methods?: string[]
}

const apiMethods: ApiMethod[] = [
  // Primitives
  { name: 'v.string()', description: 'Creates a string validator with chainable methods', category: 'Primitives', signature: 'v.string(params?: string | { error?, message? }): VldString', methods: ['.min(n)', '.max(n)', '.length(n)', '.email()', '.url({hostname?, protocol?})', '.uuid()', '.regex(pattern)', '.startsWith(str)', '.endsWith(str)', '.includes(str)', '.trim()', '.lowercase()', '.uppercase()', '.toLowerCase()', '.toUpperCase()', '.jwt({alg?})', '.nonempty()'], example: `const schema = v.string().min(2).max(100).email()` },
  { name: 'v.number()', description: 'Creates a number validator', category: 'Primitives', signature: 'v.number(params?: string | { error?, message? }): VldNumber', methods: ['.min(n)', '.max(n)', '.int()', '.positive()', '.negative()', '.nonnegative()', '.nonpositive()', '.finite()', '.safe()', '.multipleOf(n)'], example: `const schema = v.number().int().positive().max(100)` },
  { name: 'v.boolean()', description: 'Creates a boolean validator', category: 'Primitives', signature: 'v.boolean(params?: string | { error?, message? }): VldBoolean', example: `const schema = v.boolean()` },
  { name: 'v.bigint()', description: 'Creates a bigint validator', category: 'Primitives', signature: 'v.bigint(params?: string | { error?, message? }): VldBigInt', methods: ['.min(n)', '.max(n)', '.positive()', '.negative()', '.nonnegative()', '.nonpositive()'], example: `const schema = v.bigint().positive()` },
  { name: 'v.date()', description: 'Date instance validation (Zod: strings/numbers are rejected - use v.coerce.date() or v.dateLegacy())', category: 'Primitives', signature: 'v.date(params?: string | { error?, message? }): VldDate', methods: ['.min(date)', '.max(date)', '.between(min, max)'], example: `const schema = v.date().min(new Date())` },
  { name: 'v.symbol()', description: 'Creates a symbol validator', category: 'Primitives', signature: 'v.symbol(): VldSymbol' },
  { name: 'v.int()', description: 'Shorthand for integer validation', category: 'Primitives', signature: 'v.int(): VldNumber', example: `const schema = v.int() // same as v.number().int()` },
  { name: 'v.int64()', description: "Signed 64-bit integer as a bigint with Zod's exact range checks (number inputs are rejected)", category: 'Primitives', signature: 'v.int64(): VldBigInt', example: `const schema = v.int64() // -9223372036854775808n .. 9223372036854775807n` },
  { name: 'v.uint64()', description: "Unsigned 64-bit integer as a bigint with Zod's exact range checks", category: 'Primitives', signature: 'v.uint64(): VldBigInt', example: `const schema = v.uint64() // 0n .. 18446744073709551615n` },
  { name: 'v.int32()', description: '32-bit signed integer validation', category: 'Primitives', signature: 'v.int32(): VldNumber' },
  { name: 'v.null()', description: 'Validates null values only', category: 'Primitives', signature: 'v.null(): VldNull' },
  { name: 'v.undefined()', description: 'Validates undefined values only', category: 'Primitives', signature: 'v.undefined(): VldUndefined' },
  { name: 'v.void()', description: 'Alias for undefined validation', category: 'Primitives', signature: 'v.void(): VldUndefined' },
  { name: 'v.any()', description: 'Accepts any value without validation', category: 'Primitives', signature: 'v.any(): VldAny' },
  { name: 'v.unknown()', description: 'Unknown type validator', category: 'Primitives', signature: 'v.unknown(): VldUnknown' },
  { name: 'v.never()', description: 'Never type - always fails', category: 'Primitives', signature: 'v.never(): VldNever' },
  { name: 'v.nan()', description: 'Validates NaN values', category: 'Primitives', signature: 'v.nan(): VldNaN' },
  { name: 'v.stringbool()', description: 'String to boolean with custom truthy/falsy values (Zod: only the configured strings pass, never a boolean)', category: 'Primitives', signature: 'v.stringbool(options?): VldStringBool', example: `const schema = v.stringbool({ truthy: ['yes', '1'], falsy: ['no', '0'] })` },

  // Complex Types
  { name: 'v.object()', description: 'Creates an object validator with shape', category: 'Objects', signature: 'v.object(shape): VldObject', methods: ['.strict()', '.passthrough()', '.partial()', '.pick(keys)', '.omit(keys)', '.extend(shape)', '.merge(schema)', '.safeExtend(shape)'], example: `const schema = v.object({\n  name: v.string(),\n  age: v.number().optional()\n})` },
  { name: 'v.strictObject()', description: 'Strict object - no extra properties allowed', category: 'Objects', signature: 'v.strictObject(shape): VldObject' },
  { name: 'v.looseObject()', description: 'Loose object - extra properties pass through', category: 'Objects', signature: 'v.looseObject(shape): VldObject' },
  { name: 'v.array()', description: 'Creates an array validator', category: 'Arrays', signature: 'v.array(itemValidator): VldArray', methods: ['.min(n)', '.max(n)', '.length(n)', '.nonempty()', '.unique()'], example: `const schema = v.array(v.string()).min(1).max(10)` },
  { name: 'v.tuple()', description: 'Fixed-length array with specific types', category: 'Arrays', signature: 'v.tuple(items): VldTuple', example: `const schema = v.tuple([v.string(), v.number()])` },
  { name: 'v.set()', description: 'Set collection validator', category: 'Arrays', signature: 'v.set(itemValidator): VldSet', example: `const schema = v.set(v.string())` },
  { name: 'v.map()', description: 'Map collection validator', category: 'Arrays', signature: 'v.map(keyValidator, valueValidator): VldMap', example: `const schema = v.map(v.string(), v.number())` },
  { name: 'v.record()', description: 'Dictionary/record validator', category: 'Objects', signature: 'v.record(keySchema, valueSchema): VldRecord', methods: ['.partial()', '.loose()'], example: `const schema = v.record(v.string(), v.number())` },
  { name: 'v.partialRecord()', description: 'Record whose keys are all optional (useful with enum keys)', category: 'Objects', signature: 'v.partialRecord(keySchema, valueSchema): VldRecord' },

  // Zod core surface
  {
    name: 'v.core',
    description: 'Zod z.core mirrored on the root namespace: 312 names (classes, _* factories, checks, helpers, compile surface, JSON Schema pass-throughs). A plain object of getters - a bundle that never reads a core name drops it entirely.',
    category: 'Zod Core',
    signature: 'v.core.$ZodString, v.core._array(...), v.core.toDotPath(path), v.core.isValidJWT(value)',
    example: `const core = v.core\ncore._min(3)                 // bound check schema (number/bigint/Date)\ncore.toDotPath(['a', 0])     // 'a[0]'\ncore.isValidIBAN('DE89370400440532013000') // true`,
  },
  {
    name: 'v.core._*()',
    description: 'Zod call-shape adapters: every _* factory accepts Zod optional leading class argument, e.g. _array($ZodArray, schema), _record($ZodRecord, key, value) or _check(fn) with the payload-issues contract. Same surface on @oxog/vld/v4/core.',
    category: 'Zod Core',
    signature: 'v.core._array(Class?, schema), v.core._record(Class?, key, value), v.core._check(fn)',
    example: `const { _array, _check, $ZodArray } = v.core\n_array($ZodArray, v.string())\n_check((payload: { issues: unknown[] }) => { payload.issues.push({ message: 'no' }) })`,
  },

  // Composition
  { name: 'v.union()', description: 'Union type - matches any of the validators', category: 'Composition', signature: 'v.union(validators): VldUnion', example: `const schema = v.union([v.string(), v.number()])` },
  { name: 'v.intersection()', description: 'Intersection type - must match all validators', category: 'Composition', signature: 'v.intersection(a, b): VldIntersection', example: `const schema = v.intersection(\n  v.object({ name: v.string() }),\n  v.object({ age: v.number() })\n)` },
  { name: 'v.discriminatedUnion()', description: 'Union that picks the option by a discriminator field', category: 'Composition', signature: 'v.discriminatedUnion(key, options): VldDiscriminatedUnion', example: `const schema = v.discriminatedUnion("type", [\n  v.object({ type: v.literal("a"), a: v.string() }),\n  v.object({ type: v.literal("b"), b: v.number() }),\n])` },
  { name: 'v.xor()', description: 'XOR validation - exactly one must match', category: 'Composition', signature: 'v.xor(options): VldXor', example: `const schema = v.xor([\n  v.object({ email: v.string() }),\n  v.object({ phone: v.string() })\n])` },
  { name: 'v.literal()', description: 'Validates exact literal value', category: 'Composition', signature: 'v.literal(value): VldLiteral', example: `const schema = v.literal("active")` },
  { name: 'v.enum()', description: 'Enum with fixed string values', category: 'Composition', signature: 'v.enum(values): VldEnum', example: `const schema = v.enum(["admin", "user", "guest"])\n// v.enum("admin", "user", "guest") is also accepted` },

  // Utility Types
  { name: 'v.optional()', description: 'Makes validator accept undefined', category: 'Modifiers', signature: 'v.optional(validator): VldOptional', example: `const schema = v.optional(v.string())` },
  { name: 'v.nullable()', description: 'Makes validator accept null', category: 'Modifiers', signature: 'v.nullable(validator): VldNullable', example: `const schema = v.nullable(v.string())` },
  { name: 'v.nullish()', description: 'Makes validator accept null or undefined', category: 'Modifiers', signature: 'v.nullish(validator): VldNullish' },
  { name: 'v.lazy()', description: 'Deferred evaluation for recursive schemas', category: 'Modifiers', signature: 'v.lazy(getter): VldLazy', example: `import { v, type VldBase } from "@oxog/vld"\n\ntype Node = { children: Node[] }\nconst nodeSchema: VldBase<unknown, Node> = v.lazy(() =>\n  v.object({ children: v.array(nodeSchema) })\n)` },
  { name: 'v.preprocess()', description: 'Transform input before validation', category: 'Modifiers', signature: 'v.preprocess(fn, schema): VldPreprocess', example: `const schema = v.preprocess(\n  (val) => String(val).trim(),\n  v.string().min(1)\n)` },

  // String Formats (29 formats)
  { name: 'v.email()', description: 'Email address validation', category: 'String Formats', signature: 'v.email(options?): VldString' },
  { name: 'v.uuid()', description: 'UUID validation (all versions)', category: 'String Formats', signature: 'v.uuid(options?): VldString' },
  { name: 'v.uuidv4()', description: 'UUIDv4 specific validation', category: 'String Formats', signature: 'v.uuidv4(): VldString' },
  { name: 'v.hostname()', description: 'Hostname validation', category: 'String Formats', signature: 'v.hostname(): VldString' },
  { name: 'v.emoji()', description: 'Emoji validation', category: 'String Formats', signature: 'v.emoji(): VldString' },
  { name: 'v.base64()', description: 'Base64 string validation', category: 'String Formats', signature: 'v.base64(): VldString' },
  { name: 'v.base64url()', description: 'URL-safe Base64 validation', category: 'String Formats', signature: 'v.base64url(): VldString' },
  { name: 'v.hex()', description: 'Hexadecimal string validation', category: 'String Formats', signature: 'v.hex(): VldString' },
  { name: 'v.jwt()', description: 'JWT validation: the header is decoded and its alg honoured (Zod)', category: 'String Formats', signature: 'v.jwt(options?): VldStringFormat' },
  { name: 'v.nanoid()', description: 'Nanoid validation', category: 'String Formats', signature: 'v.nanoid(): VldString' },
  { name: 'v.cuid()', description: 'CUID validation', category: 'String Formats', signature: 'v.cuid(): VldString' },
  { name: 'v.cuid2()', description: 'CUIDv2 validation', category: 'String Formats', signature: 'v.cuid2(): VldString' },
  { name: 'v.ulid()', description: 'ULID validation', category: 'String Formats', signature: 'v.ulid(): VldString' },
  { name: 'v.ipv4()', description: 'IPv4 address validation', category: 'String Formats', signature: 'v.ipv4(): VldString' },
  { name: 'v.ipv6()', description: 'IPv6 address validation', category: 'String Formats', signature: 'v.ipv6(): VldString' },
  { name: 'v.mac()', description: 'MAC address validation', category: 'String Formats', signature: 'v.mac(): VldString' },
  { name: 'v.cidrv4()', description: 'IPv4 CIDR block validation', category: 'String Formats', signature: 'v.cidrv4(): VldString' },
  { name: 'v.cidrv6()', description: 'IPv6 CIDR block validation', category: 'String Formats', signature: 'v.cidrv6(): VldString' },
  { name: 'v.e164()', description: 'E.164 phone number validation', category: 'String Formats', signature: 'v.e164(): VldString' },
  { name: 'v.hash()', description: 'Hash validation (md5, sha1, sha256, etc.)', category: 'String Formats', signature: 'v.hash(algorithm): VldString', example: `const schema = v.hash("sha256")` },
  { name: 'v.iso.date()', description: 'ISO 8601 date validation', category: 'String Formats', signature: 'v.iso.date(): VldString' },
  { name: 'v.iso.time()', description: 'ISO 8601 time validation', category: 'String Formats', signature: 'v.iso.time(): VldString' },
  { name: 'v.iso.dateTime()', description: 'ISO 8601 datetime validation', category: 'String Formats', signature: 'v.iso.dateTime(options?): VldString' },
  { name: 'v.iso.duration()', description: 'ISO 8601 duration validation', category: 'String Formats', signature: 'v.iso.duration(): VldString' },

  // Coercion
  { name: 'v.coerce.string()', description: 'Coerce any value to string', category: 'Coercion', signature: 'v.coerce.string(): VldString', example: `v.coerce.string().parse(123) // "123"` },
  { name: 'v.coerce.number()', description: 'Coerce string/boolean to number', category: 'Coercion', signature: 'v.coerce.number(): VldNumber', example: `v.coerce.number().parse("42") // 42` },
  { name: 'v.coerce.boolean()', description: 'Coerce string/number to boolean', category: 'Coercion', signature: 'v.coerce.boolean(): VldBoolean', example: `v.coerce.boolean().parse("true") // true` },
  { name: 'v.coerce.date()', description: 'Coerce string/number to Date', category: 'Coercion', signature: 'v.coerce.date(): VldDate', example: `v.coerce.date().parse("2024-01-15") // Date` },
  { name: 'v.coerce.bigint()', description: 'Coerce string/number to BigInt', category: 'Coercion', signature: 'v.coerce.bigint(): VldBigInt', example: `v.coerce.bigint().parse("123") // 123n` },

  // Advanced
  { name: 'v.json()', description: 'Validates JSON-compatible values (Zod z.json()); strings are not parsed - use codecs.jsonCodec for that', category: 'Advanced', signature: 'v.json(schema?): VldJson', example: `const schema = v.json(v.object({ name: v.string() }))` },
  { name: 'v.custom()', description: 'Create custom validator', category: 'Advanced', signature: 'v.custom(predicate?, message?): VldCustom', example: `class MyClass {}\nconst schema = v.custom<MyClass>(\n  (val) => val instanceof MyClass,\n  "Must be MyClass instance"\n)` },
  { name: '.check(fn)', description: 'Zod ctx contract: fn receives { value, issues } and fails by pushing raw issues; check schemas validate the value directly', category: 'Advanced', signature: 'schema.check(fn | checkSchema)', example: `v.string().check(({ value, issues }) => {
  if (!value.startsWith("ok")) issues.push({ code: "custom", message: "needs ok" })
})` },
  { name: 'v.exactOptional(schema)', description: 'Key may be absent, but an explicit undefined is rejected (Zod); parsed directly it delegates to the inner schema', category: 'Advanced', signature: 'v.exactOptional(schema)', example: `v.object({ a: v.string().exactOptional() }).parse({}) // ok; { a: undefined } rejects` },
  { name: 'v.dateLegacy()', description: "Migration path: keeps VLD's pre-parity coercing date behaviour (strings/numbers accepted)", category: 'Advanced', signature: 'v.dateLegacy(): VldDate', example: `v.dateLegacy().parse("2024-01-15") // Date` },
  { name: 'v.compile(schema)', description: 'AOT-compile a schema; when new Function is blocked (CSP, edge runtimes) an interpreter serves .validate() instead and parse keeps the runtime path - the verdicts are the same', category: 'Advanced', signature: 'v.compile(schema)', example: `const fast = v.compile(v.object({ id: v.string() }))` },
  { name: 'v.file()', description: 'File validation with .min(bytes), .max(bytes), .size(min, max) and .mime(types)', category: 'Advanced', signature: 'v.file(): VldFile', example: `const schema = v.file().max(5 * 1024 * 1024).mime(["image/png", "image/jpeg"])` },
  { name: 'v.function()', description: 'Function type validation', category: 'Advanced', signature: 'v.function(): VldFunction' },
  { name: 'v.templateLiteral()', description: 'Template literal validation with Zod-exact patterns (a bare string slot matches empty - use .min(1) to require content)', category: 'Advanced', signature: 'v.templateLiteral(parts): VldTemplateLiteral', example: `const schema = v.templateLiteral(["user_", v.number()])` },

  // Binary
  { name: 'v.uint8Array()', description: 'Uint8Array validation', category: 'Binary', signature: 'v.uint8Array(): VldUint8Array' },
  { name: 'v.base64Bytes()', description: 'Base64-encoded bytes validation', category: 'Binary', signature: 'v.base64Bytes(): VldBase64Bytes' },
  { name: 'v.hexBytes()', description: 'Hex-encoded bytes validation', category: 'Binary', signature: 'v.hexBytes(): VldHexBytes' },

  // Methods
  { name: '.parse()', description: 'Validates and returns typed data, throws VldError on failure', category: 'Methods', signature: 'schema.parse(value): T', example: `const user = v.object({ name: v.string() }).parse({ name: "Ada" }) // throws if invalid` },
  { name: '.safeParse()', description: 'Returns data or validation issues. User callbacks can still throw exceptions.', category: 'Methods', signature: 'schema.safeParse(value): { success, data } | { success, error }', example: `const result = v.number().safeParse("42")\nif (result.success) {\n  console.log(result.data)\n} else {\n  console.log(result.error.issues[0].message) // "Invalid input: expected number, received string"\n}` },
  { name: '.isValid()', description: 'Returns boolean indicating validity', category: 'Methods', signature: 'schema.isValid(value): boolean', example: `const ok: boolean = v.string().email().isValid("a@b.co") // true` },
  { name: '.parseOrDefault()', description: 'Parse with fallback default value', category: 'Methods', signature: 'schema.parseOrDefault(value, defaultValue): T' },
  { name: '.transform()', description: 'Transform validated output', category: 'Methods', signature: 'schema.transform(fn): VldTransform', example: `const schema = v.string().transform(s => s.toUpperCase())` },
  { name: '.refine()', description: 'Add custom validation logic', category: 'Methods', signature: 'schema.refine(predicate, message?): VldRefine', example: `const schema = v.string().refine(\n  s => s.includes("@"),\n  "Must contain @"\n)` },
  { name: '.superRefine()', description: 'Advanced refinement with context', category: 'Methods', signature: 'schema.superRefine(refinement): VldSuperRefine', example: `const schema = v.object({ a: v.string(), b: v.string() }).superRefine((data, ctx) => {\n  if (data.a !== data.b) {\n    ctx.addIssue({ code: "custom", message: "Must match" })\n  }\n})` },
  { name: '.apply()', description: 'External function chaining', category: 'Methods', signature: 'schema.apply(fn): VldApply' },
  { name: '.default()', description: 'Provide default for undefined inputs', category: 'Methods', signature: 'schema.default(value): VldDefault', example: `const schema = v.string().default("anonymous")` },
  { name: '.catch()', description: 'Catch errors and return fallback', category: 'Methods', signature: 'schema.catch(fallback): VldCatch', example: `const schema = v.number().catch(0)` },
  { name: '.optional()', description: 'Allow undefined', category: 'Methods', signature: 'schema.optional(): VldOptional' },
  { name: '.nullable()', description: 'Allow null', category: 'Methods', signature: 'schema.nullable(): VldNullable' },
  { name: '.nullish()', description: 'Allow null or undefined', category: 'Methods', signature: 'schema.nullish(): VldNullish' },

  // Codecs
  { name: 'stringToNumber', description: 'Parse string to number (bidirectional)', category: 'Codecs', signature: 'import { stringToNumber } from "@oxog/vld"', example: `import { stringToNumber } from "@oxog/vld"\n\nstringToNumber.decode("123") // 123\nstringToNumber.encode(123) // "123"` },
  { name: 'stringToInt', description: 'Parse string to integer', category: 'Codecs', signature: 'import { stringToInt } from "@oxog/vld"' },
  { name: 'stringToBigInt', description: 'Parse string to BigInt', category: 'Codecs', signature: 'import { stringToBigInt } from "@oxog/vld"' },
  { name: 'stringToBoolean', description: 'Parse string to boolean', category: 'Codecs', signature: 'import { stringToBoolean } from "@oxog/vld"' },
  { name: 'isoDatetimeToDate', description: 'ISO 8601 string to Date', category: 'Codecs', signature: 'import { isoDatetimeToDate } from "@oxog/vld"' },
  { name: 'epochSecondsToDate', description: 'Unix seconds to Date', category: 'Codecs', signature: 'import { epochSecondsToDate } from "@oxog/vld"' },
  { name: 'epochMillisToDate', description: 'Unix milliseconds to Date', category: 'Codecs', signature: 'import { epochMillisToDate } from "@oxog/vld"' },
  { name: 'jsonCodec', description: 'JSON string codec with optional validation', category: 'Codecs', signature: 'import { jsonCodec } from "@oxog/vld" - jsonCodec(schema?)' },
  { name: 'base64Json', description: 'Base64-encoded JSON codec', category: 'Codecs', signature: 'import { base64Json } from "@oxog/vld" - base64Json(schema?)' },
  { name: 'stringToURL', description: 'String to URL object', category: 'Codecs', signature: 'import { stringToURL } from "@oxog/vld"' },
  { name: 'stringToHttpURL', description: 'String to HTTP/HTTPS URL', category: 'Codecs', signature: 'import { stringToHttpURL } from "@oxog/vld"' },
  { name: 'uriComponent', description: 'URI component encoding/decoding', category: 'Codecs', signature: 'import { uriComponent } from "@oxog/vld"' },
  { name: 'base64ToBytes', description: 'Base64 to Uint8Array', category: 'Codecs', signature: 'import { base64ToBytes } from "@oxog/vld"' },
  { name: 'hexToBytes', description: 'Hex string to Uint8Array', category: 'Codecs', signature: 'import { hexToBytes } from "@oxog/vld"' },
  { name: 'utf8ToBytes', description: 'UTF-8 string to Uint8Array', category: 'Codecs', signature: 'import { utf8ToBytes } from "@oxog/vld"' },
  { name: 'jwtPayload', description: 'JWT payload decoder', category: 'Codecs', signature: 'import { jwtPayload } from "@oxog/vld" - jwtPayload(schema?)' },

  // Error Handling
  { name: 'prettifyError()', description: 'Convert error to human-readable format', category: 'Errors', signature: 'prettifyError(error): string', example: `import { v, prettifyError } from "@oxog/vld"\n\nconst result = v.string().min(2).safeParse("J")\nif (!result.success) {\n  console.log(prettifyError(result.error))\n  // ✖ Too small: expected string to have >=2 characters\n}` },
  { name: 'flattenError()', description: 'Convert error to flat form structure', category: 'Errors', signature: 'flattenError(error): FlattenedError', example: `import { v, flattenError } from "@oxog/vld"\n\nconst result = v.object({ name: v.string() }).safeParse({})\nif (!result.success) {\n  const { fieldErrors } = flattenError(result.error)\n}` },
  { name: 'treeifyError()', description: 'Convert error to nested tree structure', category: 'Errors', signature: 'treeifyError(error): ErrorTree' },

  // i18n
  { name: 'setLocale()', description: 'Set global validation message locale', category: 'i18n', signature: 'setLocale(locale: string): void', example: `import { setLocale } from "@oxog/vld"\n\nsetLocale("tr") // Turkish\nsetLocale("ja") // Japanese` },
  { name: 'getLocale()', description: 'Get current locale', category: 'i18n', signature: 'getLocale(): string' },
  { name: 'getMessages()', description: 'Get all messages for current locale', category: 'i18n', signature: 'getMessages(): Messages' },

  // Result Pattern
  { name: 'Ok()', description: 'Create a successful result', category: 'Result Pattern', signature: 'Ok<T>(value: T): Result<T, never>', example: `import { Ok } from "@oxog/vld"\n\nconst success = Ok(42) // { success: true, data: 42 }` },
  { name: 'Err()', description: 'Create a failure result', category: 'Result Pattern', signature: 'Err<E>(error: E): Result<never, E>', example: `import { Err } from "@oxog/vld"\n\nconst failure = Err(new Error("failed")) // { success: false, error: Error }` },
  { name: 'tryCatch()', description: 'Wrap throwable operations in a Result', category: 'Result Pattern', signature: 'tryCatch<T>(fn: () => T): Result<T, Error>  (tryCatchAsync for promises)', example: `import { tryCatch } from "@oxog/vld"\n\nconst result = tryCatch(() => JSON.parse('{"a":1}'))` },
  { name: 'match()', description: 'Pattern match on a Result', category: 'Result Pattern', signature: 'match<T, E, R>(result, { ok, err }): R', example: `import { Ok, match } from "@oxog/vld"\n\nconst value = match(Ok(21), {\n  ok: (n) => n * 2,\n  err: () => 0,\n}) // 42` },
  { name: 'map()', description: 'Transform the success value', category: 'Result Pattern', signature: 'map<T, E, U>(result, fn): Result<U, E>', example: `import { Ok, map } from "@oxog/vld"\n\nconst doubled = map(Ok(21), (x) => x * 2) // Ok(42)` },
  { name: 'flatMap()', description: 'Chain Result-returning operations', category: 'Result Pattern', signature: 'flatMap<T, E, U>(result, fn): Result<U, E>' },
  { name: 'unwrapOr()', description: 'Get value with fallback', category: 'Result Pattern', signature: 'unwrapOr<T, E>(result, defaultValue: T): T', example: `import { Err, unwrapOr } from "@oxog/vld"\n\nconst value = unwrapOr(Err(new Error("nope")), "default") // "default"` },
  { name: 'isOk()', description: 'Type guard for success', category: 'Result Pattern', signature: 'isOk(result): boolean (type guard)' },
  { name: 'isErr()', description: 'Type guard for failure', category: 'Result Pattern', signature: 'isErr(result): boolean (type guard)' },
  { name: 'all()', description: 'Combine multiple Results', category: 'Result Pattern', signature: 'all<T>(results: Result<T>[]): Result<T[]>', example: `import { Ok, all } from "@oxog/vld"\n\nconst combined = all([Ok(1), Ok(2), Ok(3)]) // Ok([1, 2, 3])` },

  // Plugin System
  { name: 'definePlugin()', description: 'Define a plugin: named validator factories, transforms, codecs and hooks', category: 'Plugin System', signature: 'definePlugin(config): VldPlugin', example: `import { v, definePlugin } from "@oxog/vld"\n\nconst plugin = definePlugin({\n  name: "my-plugin",\n  version: "1.0.0",\n  validators: { phone: () => v.string().regex(/^\\+?[1-9]\\d{1,14}$/) },\n})` },
  { name: 'usePlugin()', description: 'Install a plugin into the shared kernel (getVldKernel())', category: 'Plugin System', signature: 'usePlugin(plugin): VldKernelInstance' },
  { name: 'createVldKernel()', description: 'Create an isolated plugin registry. It does not change how schemas parse; look validators up with kernel.getValidator(name)', category: 'Plugin System', signature: 'createVldKernel(options?): VldKernelInstance', example: `import { v, definePlugin, createVldKernel } from "@oxog/vld"\n\nconst myPlugin = definePlugin({ name: "ids", version: "1.0.0", validators: { id: () => v.string().uuid() } })\nconst kernel = createVldKernel({ plugins: [myPlugin] })\nkernel.getValidator("id")?.isValid("not-a-uuid") // false` },
  { name: 'getVldKernel()', description: 'Get the global kernel instance', category: 'Plugin System', signature: 'getVldKernel(): VldKernelInstance' },
  { name: 'resetVldKernel()', description: 'Reset the global kernel', category: 'Plugin System', signature: 'resetVldKernel(): Promise<void>' },

  // Event Emitter
  { name: 'createEmitter()', description: 'Create a typed event emitter (a utility - schemas do not emit events while parsing)', category: 'Event Emitter', signature: 'createEmitter<T>(): Emitter<T>', example: `import { createEmitter } from "@oxog/vld"\n\nconst emitter = createEmitter<{ saved: { id: string } }>()\nemitter.on("saved", ({ id }) => console.log(id))\nemitter.emit("saved", { id: "42" })` },
  { name: 'createEventBus()', description: 'Emitter with createScope() for listeners you dispose together', category: 'Event Emitter', signature: 'createEventBus<T>(): Emitter<T> & { createScope() }' },
  { name: 'withEmitter()', description: 'Class mixin that adds on/once/off/emit to a class', category: 'Event Emitter', signature: 'withEmitter<T>()(BaseClass): typeof BaseClass & Emitter methods' },
  { name: 'emitter.on()', description: 'Subscribe to an event', category: 'Event Emitter', signature: 'on(event, handler, options?): () => void' },
  { name: 'emitter.once()', description: 'Subscribe to event once', category: 'Event Emitter', signature: 'once(event, handler): unsubscribe' },
  { name: 'emitter.emit()', description: 'Emit an event', category: 'Event Emitter', signature: 'emit(event, payload): void' },

  // Logger
  { name: 'createLogger()', description: 'Create a logger instance', category: 'Logger', signature: 'createLogger(options?): Logger', example: `import { createLogger } from "@oxog/vld"\n\nconst logger = createLogger({ name: "app", level: "debug" })\nlogger.info("ready")` },
  { name: 'initLogger()', description: 'Initialize the global logger', category: 'Logger', signature: 'initLogger(options?): Logger' },
  { name: 'getLogger()', description: 'Get the global logger', category: 'Logger', signature: 'getLogger(): Logger | null' },
  { name: 'setLogLevel()', description: 'Set log level at runtime', category: 'Logger', signature: 'setLogLevel(level): void', example: `import { setLogLevel } from "@oxog/vld"\n\nsetLogLevel("warn")` },
  { name: 'enableDebug()', description: 'Enable debug logging', category: 'Logger', signature: 'enableDebug(): void' },
  { name: 'disableLogging()', description: 'Set the global logger level to "silent"', category: 'Logger', signature: 'disableLogging(): void' },

  // AOT Compile - mirrors Zod's compile()
  { name: 'v.compile()', description: 'AOT-compile a schema to a flat if/typeof guard. Returns a compiled copy whose _zod.bag.validator is set; the original schema is unchanged. Pass { JITless: true } to use the interpreter instead of new Function.', category: 'AOT Compile', signature: 'v.compile(schema, options?): T', example: `import { v, compile } from "@oxog/vld"

const schema = v.object({ name: v.string(), age: v.number() })
const compiled = compile(schema)
compiled.parse({ name: "ada", age: 30 }) // { name: "ada", age: 30 }
v.validate(compiled, { name: "ada", age: 30 }) // true` },
  { name: 'v.validate()', description: 'Boolean validator. Reads _zod.bag.validator when present, falls back to safeParse for uncompiled schemas.', category: 'AOT Compile', signature: 'v.validate(schema, value): boolean', example: `import { v, compile } from "@oxog/vld"

const compiled = compile(v.string().email())
v.validate(compiled, "user@example.com") // true
v.validate(compiled, "not-an-email")     // false` },
  { name: 'v.validateAsync()', description: 'Async boolean validator. Resolves to true on success, false on failure.', category: 'AOT Compile', signature: 'v.validateAsync(schema, value): Promise<boolean>', example: `import { v, compile, validateAsync } from "@oxog/vld"

const compiled = compile(v.string().email())
await validateAsync(compiled, "user@example.com") // true` },
  { name: 'v.properties()', description: 'All-keys-optional object schema. Equivalent to v.object(shape with every key optional()).', category: 'AOT Compile', signature: 'v.properties(shape): VldObject', example: `import { v } from "@oxog/vld"

const schema = v.properties({ a: v.string(), b: v.number() })
schema.parse({ a: "x" })        // ok, b is optional
schema.parse({ a: "x", b: 1 })  // ok` },
  { name: 'v.getDiscriminatedOption()', description: 'Look up a discriminatedUnion option by discriminator value at runtime. Returns undefined if no match.', category: 'AOT Compile', signature: 'v.getDiscriminatedOption(discriminator, options, value): VldBase | undefined' },
  { name: 'v.memoizer()', description: 'Build a v4-core-compatible memoizer. The returned function caches the most recent (input, output) pair.', category: 'AOT Compile', signature: 'v.memoizer(): (input: unknown, output?: unknown) => unknown' },
  { name: 'v.toZod()', description: 'Convert a raw value (or VLD schema) to a VLD schema. Convenience for the v4-core toZod helper.', category: 'AOT Compile', signature: 'v.toZod(value): VldBase', example: `import { v } from "@oxog/vld"

const schema = v.toZod({ a: v.string() }) // wraps in v.object if shape, returns as-is if VldBase
const str = v.toZod("hello")              // v.string()` },
  { name: 'v.ZodCompileError', description: 'Error class for AOT compile failures (available on the v namespace).', category: 'AOT Compile', signature: 'class ZodCompileError extends Error' },
  { name: 'ZodCompileAsyncError', description: 'Async variant of ZodCompileError for validateAsync paths.', category: 'AOT Compile', signature: 'class ZodCompileAsyncError extends Error' },
  { name: 'ZodCompileUnsupportedError', description: 'Thrown when a schema feature cannot be lowered to an AOT compile body (e.g. custom refinements, async transforms).', category: 'AOT Compile', signature: 'class ZodCompileUnsupportedError extends Error' },

  // Zod 4.6 parity (v3.0.5+ NEW) — boolean validate, IBAN, instance properties, external parsers
  { name: 'schema.validate()', description: 'Zod 4.6 boolean validation with no result objects. Short-circuits on the first failed check, compiles the schema on the first call, and narrows via a type predicate. See the Benchmarks page for measured numbers.', category: 'Zod 4.6 (v3.0.5+)', signature: 'schema.validate(data): data is TInput', example: `import { v } from "@oxog/vld"

const User = v.object({ name: v.string(), age: v.number().int() })
User.validate({ name: "ada", age: 36 }) // true
User.validate({ name: "ada", age: 1.5 }) // false - no error object built

// Type-guard narrowing
const input: unknown = "hello"
if (v.string().validate(input)) input.length // narrowed to string` },
  { name: 'schema.validateAsync()', description: 'Async boolean validation for schemas with async refinements. Resolves to true/false.', category: 'Zod 4.6 (v3.0.5+)', signature: 'schema.validateAsync(data): Promise<boolean>', example: `const taken = new Set(["admin"])
const unique = v.string().refine(async (s) => !taken.has(s))
await unique.validateAsync("value") // true` },
  { name: 'v.iban()', description: 'Zod 4.6 electronic IBAN format: pattern check plus the ISO 7064 MOD 97-10 checksum (no BigInt). Byte-compatible accept/reject set with zod.iban().', category: 'Zod 4.6 (v3.0.5+)', signature: 'v.iban(params?): VldStringFormat', example: `v.iban().validate("GB82WEST12345698765432") // true
v.iban().validate("GB82WEST12345698765433") // false - bad checksum` },
  { name: 'v.currencyCode()', description: 'Zod 4.6 ISO 4217 three-letter currency-code format.', category: 'Zod 4.6 (v3.0.5+)', signature: 'v.currencyCode(params?): VldStringFormat', example: `v.currencyCode().validate("TRY") // true
v.currencyCode().validate("try") // false` },
  { name: 'v.instanceof(Cls).properties(shape)', description: 'Zod 4.6 instance properties: validates the class instance fields in place and returns the same instance - the prototype survives parsing. Field errors carry the field name at the head of the path.', category: 'Zod 4.6 (v3.0.5+)', signature: 'v.instanceof(Cls).properties(shape): VldCustom<Cls>', example: `class Bucket { constructor(public name: string, public volume: number) {} }

const BucketSchema = v.instanceof(Bucket).properties({
  name: v.string(),
  volume: v.number(),
})
BucketSchema.parse(new Bucket("sand", 20)) instanceof Bucket // true` },
  { name: 'v.withParser(schema, parser)', description: 'Zod 4.6 parser installation for CSP environments: install an externally generated parser as the schema fast path. Return v.INVALID to hand the value to the runtime parser. Returns a clone; the original is untouched.', category: 'Zod 4.6 (v3.0.5+)', signature: 'v.withParser(schema, parser): T', example: `const UserSchema = v.object({ id: v.string() })
const fast = v.withParser(UserSchema, (input) =>
  typeof input === "object" && input !== null && typeof (input as { id?: unknown }).id === "string"
    ? { id: (input as { id: string }).id }
    : v.INVALID
)
fast.parse({ id: "u1" }) // { id: "u1" }` },
  { name: 'toRetryMessage(failure, { input?, limit? })', description: 'LLM structured-output retries: the string to send back to a model - path, named expectation (enum values verbatim), and the received value recovered from the original input. Containers are suppressed and long strings truncated.', category: 'LLM Tooling (v3.3.0)', signature: 'toRetryMessage(failure, opts?): string', example: `import { v, toRetryMessage } from "@oxog/vld"

const schema = v.object({ office: v.enum(["HAM", "LYO"]), note: v.string().min(2) })
const input = { office: "HH", note: "x" }
const result = schema.safeParse(input)
if (!result.success) {
  const retry = toRetryMessage(result, { input })
  // /office: must be one of "HAM", "LYO", got "HH"
  // /note: Too small: expected string to have >=2 characters, got "x"
}` },
  { name: 'describeSchema(schema)', description: 'LLM first-attempt prompts: the schema constraints as prose, derived from the schema so description and enforcement cannot drift. Enum vocabularies are listed verbatim; kinds it cannot walk render as any.', category: 'LLM Tooling (v3.3.0)', signature: 'describeSchema(schema, opts?): string', example: `import { v, describeSchema } from "@oxog/vld"

describeSchema(v.object({ office: v.enum(["HAM", "LYO"]) }))
// /office: one of "HAM", "LYO"` },
  { name: 'v.INVALID', description: 'The sentinel a withParser() parser returns to delegate a value back to the runtime parser.', category: 'Zod 4.6 (v3.0.5+)', signature: 'v.INVALID: symbol' },
  { name: 'fromJSONSchema: 4.6 keywords', description: 'fromJSONSchema now enforces the six Zod 4.6 keywords: minProperties, maxProperties (counted on the raw input like Zod), uniqueItems, contains, minContains and maxContains. minItems/maxItems also bind plain arrays.', category: 'Zod 4.6 (v3.0.5+)', signature: 'v.fromJSONSchema(json)', example: `v.fromJSONSchema({
  type: "array", items: { type: "number" },
  uniqueItems: true,
  contains: { type: "number", const: 5 },
  minContains: 1, maxContains: 2,
})` },

  // V2 Method-Memoization (v3.0 NEW) — part of the drop-in speedup story
  { name: 'vV2', description: 'Factory with the same method names as v that returns the V2 classes (one shared definition plus check objects). The VLD 3.4.0 benchmark measured vV2 at 3.31x geomean vs Zod 4.6.7 on safeParse, 10/10 wins (benchmarks/dropin-median.cjs).', category: 'V2 (v3.0)', signature: 'vV2: typeof v', example: `import { vV2 } from "@oxog/vld"

const schema = vV2.string().min(1).email()
schema.parse("user@example.com") // part of the drop-in geomean vs Zod 4.6.7` },
  { name: 'v.stringV2()', description: 'V2 string with single-def + check classes. Same chain surface as v.string().', category: 'V2 (v3.0)', signature: 'v.stringV2(): VldStringV2', example: `import { v } from "@oxog/vld"

const s = v.stringV2().min(2).max(100).email()
s.parse("user@example.com")` },
  { name: 'v.numberV2()', description: 'V2 number with check classes. Same chain surface as v.number().', category: 'V2 (v3.0)', signature: 'v.numberV2(): VldNumberV2', example: `v.numberV2().int().positive().min(1).max(120).parse(25)` },
  { name: 'v.dateV2() / v.bigintV2() / v.arrayV2() / v.unionV2()', description: 'V2 variants for date, bigint, array, union, tuple, set, map, intersection, record, literal, enum, boolean, optional, nullable, nullish, refine and transform.', category: 'V2 (v3.0)', signature: 'v.*V2()', example: `import { vV2 } from "@oxog/vld"

vV2.tuple([vV2.string(), vV2.number()])
vV2.literal("active")
vV2.union([vV2.string(), vV2.number()])` },
  { name: 'v.coerce.stringV2() / v.coerce.numberV2()', description: 'V2 coercion variants - same surface as v.coerce.string() / v.coerce.number().', category: 'V2 (v3.0)', signature: 'v.coerce.stringV2() / v.coerce.numberV2()' },
  { name: 'v.setV2Mode(enabled)', description: 'Deprecated. Sets the v.useV2 flag only - the flag is not read by the factories, so v.string() etc. keep returning V1 classes. Use vV2 for the V2 classes.', category: 'V2 (v3.0)', signature: 'v.setV2Mode(enabled: boolean): void' },
  { name: 'v.useV2', description: 'Deprecated flag set by setV2Mode(); informational only.', category: 'V2 (v3.0)', signature: 'v.useV2: boolean' },
  { name: 'v.pipeline()', description: 'Alias for v.pipe(): the output of the first schema is parsed by the second.', category: 'V2 (v3.0)', signature: 'v.pipeline(a, b): VldPipe', example: `v.pipeline(v.string(), v.coerce.number()).parse("42") // 42` },

  // True Drop-in Replacement (v3.0 NEW) — `z` is a real alias for `v`
  { name: 'z (drop-in alias for v)', description: '`import { z } from "@oxog/vld"` exposes the Zod factory names and chain methods, so most code migrates by changing the import line. The main difference is the default English message text; z.string("msg") / z.string({ error }) and error-map functions taking the issue are supported since 3.4.1.', category: 'Drop-in (v3.0)', signature: 'export const z: typeof v', example: `// BEFORE
//   import { z } from 'zod'

// AFTER - only the import line changes
import { z } from '@oxog/vld'
const S = z.object({ name: z.string().min(1) })
S.parse({ name: 'x' })  // { name: 'x' }` },
  { name: 'z (namespace)', description: '`z.infer<T>` and `z.input<T>` mirror the Zod namespace for type extraction. Same as `v.infer` / `v.input`.', category: 'Drop-in (v3.0)', signature: 'namespace z { type infer<T> = v.infer<T>; type input<T> = v.input<T> }', example: `import { z } from '@oxog/vld'
const S = z.object({ name: z.string() })
type User = z.infer<typeof S>  // { name: string }` },

  // ZodError Compatibility (v3.0 NEW)
  { name: 'toZodError()', description: 'Convert a VldError into a ZodError-shaped ZodLikeError with .format() and .flatten().', category: 'ZodError Compat (v3.0)', signature: 'toZodError(vldError): ZodLikeError', example: `import { v, toZodError } from "@oxog/vld"

const r = v.object({ name: v.string().min(2) }).safeParse({ name: "J" })
if (!r.success) {
  const zodErr = toZodError(r.error)
  console.log(zodErr.flatten()) // { formErrors: [], fieldErrors: { name: [...] } }
}` },
  { name: 'toZodSafeResult()', description: 'Convert a safeParse result to a Zod-shaped result in one call. The error is a ZodLikeError instead of a raw VldError.', category: 'ZodError Compat (v3.0)', signature: 'toZodSafeResult<T>(result): { success: true; data: T } | { success: false; error: ZodLikeError }' },
  { name: 'ZodLikeError', description: 'ZodError-shaped error class. Has .name === "ZodError", .issues array, .format(), and .flatten() methods. instanceof Error, instanceof ZodLikeError.', category: 'ZodError Compat (v3.0)', signature: 'class ZodLikeError extends Error', example: `import { v, toZodError, ZodLikeError } from "@oxog/vld"

const r = v.string().min(2).safeParse("J")
if (!r.success) {
  const z = toZodError(r.error)
  z instanceof ZodLikeError  // true
  z.name === "ZodError"     // true
  z.format()                 // nested error tree
  z.flatten()                // { formErrors, fieldErrors }
}` },
]

const categoryIcons: Record<string, React.ElementType> = {
  'Primitives': Code2,
  'Objects': Box,
  'Arrays': Layers,
  'Composition': Layers,
  'Modifiers': Wand2,
  'AOT Compile': Activity,
  'String Formats': FileCode,
  'Coercion': Wand2,
  'Advanced': Shield,
  'Binary': Binary,
  'Methods': Code2,
  'Codecs': Wand2,
  'Errors': Shield,
  'i18n': Globe,
  'Result Pattern': GitBranch,
  'Plugin System': Plug,
  'Event Emitter': Activity,
  'Logger': Terminal,
  'Zod Core': Code2,
}

export function ApiPage() {
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set())

  const categories = [...new Set(apiMethods.map(m => m.category))]

  const filtered = apiMethods.filter(m => {
    const matchesSearch = m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.description.toLowerCase().includes(search.toLowerCase())
    const matchesCategory = !activeCategory || m.category === activeCategory
    return matchesSearch && matchesCategory
  })

  const toggleExpand = (name: string) => {
    setExpandedItems(prev => {
      const next = new Set(prev)
      if (next.has(name)) {
        next.delete(name)
      } else {
        next.add(name)
      }
      return next
    })
  }

  const groupedMethods = categories.reduce((acc, cat) => {
    acc[cat] = filtered.filter(m => m.category === cat)
    return acc
  }, {} as Record<string, ApiMethod[]>)

  return (
    <div className="min-h-screen">
      <div className="container-wide py-8 lg:py-12">
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="font-display text-3xl lg:text-4xl font-bold mb-4">API Reference</h1>
            <p className="text-lg text-muted-foreground">
              Complete API documentation for VLD. {apiMethods.length} methods across {categories.length} categories.
            </p>
          </div>

          {/* Search and Filters */}
          <div className="sticky top-16 z-40 bg-background/95 backdrop-blur-xl py-4 mb-6 -mx-4 px-4 border-b border-border">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search API methods..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-border bg-card focus:outline-none focus:ring-2 focus:ring-vld-primary/50"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setActiveCategory(null)}
                  className={cn(
                    'px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
                    !activeCategory ? 'bg-vld-primary text-white' : 'bg-muted hover:bg-muted/80'
                  )}
                >
                  All ({apiMethods.length})
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {categories.map(cat => {
                const count = apiMethods.filter(m => m.category === cat).length
                const Icon = categoryIcons[cat] || Code2
                return (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(activeCategory === cat ? null : cat)}
                    className={cn(
                      'px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5',
                      activeCategory === cat ? 'bg-vld-primary text-white' : 'bg-muted hover:bg-muted/80'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {cat} ({count})
                  </button>
                )
              })}
            </div>
          </div>

          {/* Results */}
          <div className="space-y-8">
            {(activeCategory ? [activeCategory] : categories).map(category => {
              const methods = groupedMethods[category]
              if (!methods || methods.length === 0) return null

              const Icon = categoryIcons[category] || Code2

              return (
                <div key={category}>
                  <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 sticky top-40 bg-background py-2">
                    <Icon className="w-5 h-5 text-vld-primary" />
                    {category}
                    <span className="text-sm font-normal text-muted-foreground">({methods.length})</span>
                  </h2>
                  <div className="space-y-3">
                    {methods.map((method) => {
                      const isExpanded = expandedItems.has(method.name)
                      const hasDetails = method.example || method.methods

                      return (
                        <div
                          key={method.name}
                          className={cn(
                            'rounded-lg border border-border bg-card transition-all',
                            hasDetails && 'cursor-pointer hover:border-vld-primary/50'
                          )}
                        >
                          <div
                            className="p-4 flex items-start justify-between gap-4"
                            onClick={() => hasDetails && toggleExpand(method.name)}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <code className="text-base font-mono font-semibold text-vld-primary">
                                  {method.name}
                                </code>
                                {method.signature && (
                                  <code className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded hidden sm:inline">
                                    {method.signature}
                                  </code>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground mt-1">{method.description}</p>
                              {method.methods && (
                                <div className="flex flex-wrap gap-1 mt-2">
                                  {method.methods.slice(0, 5).map(m => (
                                    <code key={m} className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                                      {m}
                                    </code>
                                  ))}
                                  {method.methods.length > 5 && (
                                    <span className="text-xs text-muted-foreground">+{method.methods.length - 5} more</span>
                                  )}
                                </div>
                              )}
                            </div>
                            {hasDetails && (
                              <div className="text-muted-foreground">
                                {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                              </div>
                            )}
                          </div>

                          {isExpanded && hasDetails && (
                            <div className="border-t border-border">
                              {method.methods && method.methods.length > 5 && (
                                <div className="p-4 border-b border-border">
                                  <h4 className="text-sm font-medium mb-2">All Methods</h4>
                                  <div className="flex flex-wrap gap-1">
                                    {method.methods.map(m => (
                                      <code key={m} className="text-xs bg-muted px-1.5 py-0.5 rounded">
                                        {m}
                                      </code>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {method.example && (
                                <div className="overflow-hidden">
                                  <CodeBlock
                                    code={method.example}
                                    language="typescript"
                                    filename="example.ts"
                                  />
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>

          {filtered.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <p>No methods found matching "{search}"</p>
            </div>
          )}

          {/* Supported Locales */}
          <div className="mt-12 p-6 rounded-xl bg-muted/50 border border-border">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Globe className="w-5 h-5 text-vld-primary" />
              Supported Locales (68 — every zod locale code)
            </h3>
            <div className="flex flex-wrap gap-2">
              {['en', 'tr', 'de', 'fr', 'es', 'es-MX', 'pt', 'pt-BR', 'it', 'nl', 'pl', 'ru', 'ja', 'ko', 'zh', 'ar', 'hi', 'bn', 'th', 'vi', 'id', 'sv', 'no', 'da', 'fi', 'af', 'sw'].map(locale => (
                <code key={locale} className="text-xs bg-background px-2 py-1 rounded border border-border">
                  {locale}
                </code>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
