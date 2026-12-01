import { useState } from 'react'
import { BookOpen, Code2, Boxes, Settings, Layers, ChevronRight, Search, Plug, AlertCircle, Sparkles } from 'lucide-react'
import { CodeBlock } from '@/components/ui/code-block'
import { cn } from '@/lib/utils'

interface SidebarItem {
  title: string
  slug: string
}

interface SidebarSection {
  title: string
  icon: React.ElementType
  items: SidebarItem[]
}

const sidebarSections: SidebarSection[] = [
  {
    title: 'Getting Started',
    icon: BookOpen,
    items: [
      { title: 'Introduction', slug: 'introduction' },
      { title: 'Installation', slug: 'installation' },
      { title: 'Quick Start', slug: 'quick-start' },
      { title: 'Why VLD?', slug: 'why-vld' },
    ],
  },
  {
    title: 'V2 Classes & Zod Errors',
    icon: Sparkles,
    items: [
      { title: 'vV2 Factory', slug: 'vv2-factory' },
      { title: 'ZodError Compatibility', slug: 'zod-error' },
    ],
  },
  {
    title: 'Zod 4.6',
    icon: Sparkles,
    items: [
      { title: 'Boolean .validate()', slug: 'boolean-validate' },
      { title: 'IBAN & Currency Codes', slug: 'iban-currency' },
      { title: 'Instance Properties', slug: 'instance-properties' },
      { title: 'withParser (CSP-safe)', slug: 'with-parser' },
    ],
  },
  {
    title: 'Basic Types',
    icon: Code2,
    items: [
      { title: 'String', slug: 'string' },
      { title: 'Number', slug: 'number' },
      { title: 'Boolean', slug: 'boolean' },
      { title: 'Date', slug: 'date' },
      { title: 'BigInt', slug: 'bigint' },
    ],
  },
  {
    title: 'Complex Types',
    icon: Boxes,
    items: [
      { title: 'Array', slug: 'array' },
      { title: 'Object', slug: 'object' },
      { title: 'Record', slug: 'record' },
      { title: 'Tuple', slug: 'tuple' },
      { title: 'Enum', slug: 'enum' },
      { title: 'Union', slug: 'union' },
    ],
  },
  {
    title: 'Advanced',
    icon: Layers,
    items: [
      { title: 'Codecs', slug: 'codecs' },
      { title: 'Transformations', slug: 'transformations' },
      { title: 'Refinements', slug: 'refinements' },
      { title: 'Coercion', slug: 'coercion' },
      { title: 'Error Handling', slug: 'errors' },
    ],
  },
  {
    title: 'Compatibility',
    icon: Plug,
    items: [
      { title: 'Drop-in Subpaths', slug: 'drop-in-subpaths' },
      { title: 'Result Pattern', slug: 'result-pattern' },
      { title: 'Plugin System', slug: 'plugin-system' },
      { title: 'Event Emitter', slug: 'event-emitter' },
      { title: 'Logger', slug: 'logger' },
    ],
  },
  {
    title: 'Configuration',
    icon: Settings,
    items: [
      { title: 'Localization', slug: 'localization' },
      { title: 'Custom Messages', slug: 'custom-messages' },
    ],
  },
]

interface DocContent {
  title: string
  description: string
  code: string
  lang: string
  tips?: string[]
}

const docContent: Record<string, DocContent> = {
  'vv2-factory': {
    title: 'vV2 Factory',
    description: 'vV2 is a second factory object with the same method names as v. Its string, number, date, bigint, array, union, tuple, set, map, intersection, record, literal, enum, boolean and wrapper factories return the V2 classes (one shared definition plus check objects per chain), which is what the drop-in benchmark measures.',
    code: `import { v, vV2 } from "@oxog/vld"

const email = vV2.string().min(1).email()
email.parse("user@example.com") // "user@example.com"

const age = vV2.number().int().positive()
age.safeParse(-1).success // false

// Single factories are also available on v
const name = v.stringV2().min(2).max(100)
const count = v.numberV2().int().min(0)

// Mix freely: V2 schemas are ordinary schemas
const user = v.object({ email, age, name, count })
user.safeParse({ email: "ada@example.com", age: 36, name: "Ada", count: 0 }).success // true`,
    lang: 'typescript',
    tips: [
      'vV2.enum() takes an array (vV2.enum(["a", "b"])) or, since 3.4.1, the values as arguments (vV2.enum("a", "b"))',
      'v.setV2Mode(true) is deprecated: it only sets the v.useV2 flag and does not swap the v.* factories. Import vV2 to get the V2 classes',
    ],
  },
  'zod-error': {
    title: 'ZodError Compatibility',
    description: 'Validation errors are reported as ZodError: error.name and constructor.name are "ZodError", error.issues is the Zod issue list, and .format() / .flatten() are available directly. toZodError() and toZodSafeResult() wrap an error or a result in a ZodLikeError for code that wants a separate object.',
    code: `import { v, toZodError, toZodSafeResult, ZodLikeError } from "@oxog/vld"

const schema = v.object({ name: v.string().min(2) })
const result = schema.safeParse({ name: "J" })

if (!result.success) {
  result.error.name             // "ZodError"
  result.error.issues[0].path   // ["name"]
  result.error.flatten()        // { formErrors: [], fieldErrors: { name: [...] } }
  result.error.format()         // { _errors: [], name: { _errors: [...] } }

  const zodErr = toZodError(result.error)
  zodErr instanceof ZodLikeError // true
}

// Whole result in one call
const zodResult = toZodSafeResult(schema.safeParse({ name: "Ada" }))
if (zodResult.success) {
  zodResult.data.name // "Ada"
}`,
    lang: 'typescript',
    tips: [
      'The issue structure (code, path, expected, ...) follows Zod; the default English message text does not always match Zod word for word (see the Introduction)',
    ],
  },
  'boolean-validate': {
    title: 'Boolean .validate()',
    description: 'Zod 4.6 boolean validation: check validity without building result objects or errors. VLD compiles each schema on its first .validate() call and reuses the compiled check.',
    code: `import { v } from "@oxog/vld"

const User = v.object({ name: v.string(), age: v.number().int() })

User.validate({ name: "ada", age: 36 })  // true
User.validate({ name: "ada", age: 3.5 }) // false - not an integer

// Type-guard narrowing works like Zod:
const input: unknown = "hello"
if (v.string().validate(input)) {
  input.length // narrowed to string
}

// Async refinements need validateAsync()
const isFree = async (name: string) => !["admin", "root"].includes(name)
const username = v.string().refine(isFree)
await username.validateAsync("ada") // true`,
    lang: 'typescript',
    tips: [
      'Stops at the first failed check - no issues are collected',
      'Where new Function is blocked (strict CSP, some edge runtimes) .validate() falls back to an interpreter, then to the runtime parser; the verdict is the same',
      'v.promise() schemas throw on sync .validate() - use .validateAsync()',
    ],
  },
  'iban-currency': {
    title: 'IBAN & Currency Codes',
    description: 'Zod 4.6 string formats: electronic IBAN (pattern plus the ISO 7064 MOD 97-10 checksum) and ISO 4217 currency codes.',
    code: `import { v, isValidIBAN } from "@oxog/vld"

// IBAN: pattern + checksum (no BigInt)
v.iban().validate("GB82WEST12345698765432") // true
v.iban().validate("GB82WEST12345698765433") // false - checksum fails
v.iban().validate("TR330006100519786457841326") // true

// Currency codes
v.currencyCode().validate("TRY") // true
v.currencyCode().validate("try") // false

// The checksum and the patterns are exported too
isValidIBAN("GB82WEST12345698765432") // true
v.regexes.iban
v.regexes.currencyCode`,
    lang: 'typescript',
    tips: [
      'Check digits 00, 01 and 99 are rejected by the pattern before the checksum runs',
      'IBANs must be upper case without spaces, as in Zod',
    ],
  },
  'instance-properties': {
    title: 'Instance Properties',
    description: 'Zod 4.6 z.instanceof(Class).properties(shape): validate the fields of a class instance in place. The parse output is the same instance - the prototype survives.',
    code: `import { v } from "@oxog/vld"

class Bucket {
  name: string
  volume: number
  constructor(name: string, volume: number) {
    this.name = name
    this.volume = volume
  }
}

const BucketSchema = v.instanceof(Bucket).properties({
  name: v.string().min(1),
  volume: v.number().positive(),
})

const bucket = new Bucket("sand", 20)
BucketSchema.parse(bucket) === bucket          // true - same instance
BucketSchema.validate(new Bucket("", 20))      // false - name too short
BucketSchema.validate({ name: "x", volume: 1 }) // false - not a Bucket

const result = BucketSchema.safeParse(new Bucket("", 20))
if (!result.success) result.error.issues[0].path // ["name"]`,
    lang: 'typescript',
    tips: [
      'Unlike v.object(), no plain-object copy is built - the class prototype is preserved',
      'Non-instances fail with the constructor name in the message',
    ],
  },
  'with-parser': {
    title: 'withParser (CSP-safe)',
    description: 'Zod 4.6 z.withParser(schema, parser): install an externally generated parser as the schema fast path, for example code emitted by a build-time compiler where new Function is blocked by CSP.',
    code: `import { v } from "@oxog/vld"

const UserSchema = v.object({ id: v.string() })

// A hand-written (or build-time generated) parser.
// Return v.INVALID to hand the value to the runtime parser.
const fast = v.withParser(UserSchema, (input) => {
  if (typeof input === "object" && input !== null && typeof (input as { id?: unknown }).id === "string") {
    return { id: (input as { id: string }).id }
  }
  return v.INVALID
})

fast.parse({ id: "u1" })               // { id: "u1" } - from your parser
fast.safeParse({ id: 1 }).success      // false - runtime parser reports the issue
UserSchema.validate({ id: "u1" })      // true - original schema untouched`,
    lang: 'typescript',
    tips: [
      'Returns a clone; the original schema is unchanged',
      'The parser must be synchronous and must build fresh output',
    ],
  },
  introduction: {
    title: 'Introduction',
    description: 'VLD is a TypeScript-first validation library with a Zod 4-compatible API and no runtime dependencies. `import { z } from "@oxog/vld"` gives you the same factory names, chain methods, issue structure and Zod 4 subpath entry points.',
    code: `import { v } from "@oxog/vld"

// Define a schema
const userSchema = v.object({
  name: v.string().min(2).max(100),
  email: v.string().email(),
  age: v.number().int().positive().optional(),
})

// Infer TypeScript types
type User = v.infer<typeof userSchema>

// Validate data
const result = userSchema.safeParse({
  name: "John Doe",
  email: "john@example.com",
  age: 30,
})

if (result.success) {
  const user: User = result.data
  console.log(user.name) // "John Doe"
} else {
  console.log(result.error.issues)
}`,
    lang: 'typescript',
    tips: [
      'The API surface is checked against Zod 4.6.7 by the repository\'s verify:zod script (export names and runtime types) and by differential accept/reject tests',
      'Known difference from Zod 4.6.7: default English message text for many checks (e.g. "String must be at least 2 characters" instead of "Too small: expected string to have >=2 characters", and object fields are prefixed with Invalid field "name"). The issue structure (code, path, minimum, ...) follows Zod, so match on issue.code rather than on message text',
      '`v.core` mirrors Zod\'s `z.core` surface (312 names). It is an object of getters, so a bundle that never reads it does not pay for it; `@oxog/vld/v4/core` carries the same surface as a subpath',
      'Zod 4.6 APIs are built in: .validate(), .validateAsync(), z.iban(), z.currencyCode(), z.instanceof().properties(), z.withParser()',
    ],
  },
  installation: {
    title: 'Installation',
    description: 'Install VLD using your preferred package manager.',
    code: `# npm
npm install @oxog/vld

# yarn
yarn add @oxog/vld

# pnpm
pnpm add @oxog/vld

# bun
bun add @oxog/vld`,
    lang: 'bash',
    tips: [
      'No runtime dependencies',
      'Node.js 18 or newer; also bundles for the browser (this site runs it in the Playground)',
      'ESM and CommonJS builds with type declarations for both',
    ],
  },
  'quick-start': {
    title: 'Quick Start',
    description: 'Get started with VLD in just a few lines of code.',
    code: `import { v } from "@oxog/vld"

// 1. Define your schema
const schema = v.object({
  username: v.string().min(3).max(20),
  email: v.string().email(),
  password: v.string().min(8),
  age: v.number().int().min(18).optional(),
})

// 2. Extract the TypeScript type
type FormData = v.infer<typeof schema>

const formInput: unknown = {
  username: "ada",
  email: "ada@example.com",
  password: "correct horse",
}

// 3. Validate with parse (throws on error)
try {
  const data: FormData = schema.parse(formInput)
  console.log(data.username) // "ada"
} catch (error) {
  console.error(error)
}

// 4. Or use safeParse (returns a result object)
const result = schema.safeParse(formInput)
if (result.success) {
  const data: FormData = result.data
} else {
  const errors = result.error.issues
}`,
    lang: 'typescript',
  },
  'why-vld': {
    title: 'Why VLD?',
    description: 'Zod-compatible schemas, measured speed, and a few extras that Zod does not ship.',
    code: `// 1. Zod-compatible API - change the import line
import { z } from "@oxog/vld"   // instead of: import { z } from "zod"
const schema = z.object({ name: z.string().min(2) })

// 2. Speed - measured with the repository's own benchmarks:
//    drop-in benchmark: 3.31x geomean vs Zod 4.6.7 on safeParse, 10/10 scenarios
//    (see the Benchmarks page for scenarios, conditions and raw numbers)
schema.safeParse({ name: "Ada" })
schema.validate({ name: "Ada" })   // boolean, no result object

// 3. Built-in i18n - 68 locale modules
import { setLocale } from "@oxog/vld"
setLocale("tr") // Turkish error messages

// 4. Built-in codecs
import { stringToNumber } from "@oxog/vld"
stringToNumber.decode("123") // 123

// 5. Extras: Result helpers, LLM retry messages
import { tryCatch, toRetryMessage } from "@oxog/vld"`,
    lang: 'typescript',
  },
  'drop-in-subpaths': {
    title: 'Drop-in Subpaths',
    description: 'VLD exposes Zod-compatible package entry points so applications can migrate root and Zod 4 subpath imports by changing the package name.',
    code: `// Before:
//   import { z } from "zod"
//   import * as v4 from "zod/v4"
//   import * as mini from "zod/v4-mini"
//   import * as core from "zod/v4/core"
//   import * as locales from "zod/v4/locales"

// After:
import { z } from "@oxog/vld"
import * as v4 from "@oxog/vld/v4"
import * as mini from "@oxog/vld/v4-mini"
import * as core from "@oxog/vld/v4/core"
import * as locales from "@oxog/vld/v4/locales"

const schema = z.object({
  email: z.string().email(),
})`,
    lang: 'typescript',
    tips: [
      'npm run verify:zod compares exports and typeof values against the installed Zod',
      'npm run verify:drop-in compiles and runs the same TypeScript app with both packages',
      'npm run release:check runs both checks before publishing',
    ],
  },
  string: {
    title: 'String Validation',
    description: 'String validators with comprehensive validation methods.',
    code: `import { v } from "@oxog/vld"

// Basic string
const str = v.string()

// With validations
const email = v.string().email()
const url = v.string().url()
const uuid = v.string().uuid()

// Length constraints
const username = v.string()
  .min(3, "Username must be at least 3 characters")
  .max(20, "Username cannot exceed 20 characters")

// Pattern matching
const phone = v.string().regex(/^\\+?[1-9]\\d{1,14}$/)

// Transformations
const trimmed = v.string().trim()
const lower = v.string().toLowerCase()
const upper = v.string().toUpperCase()

// IP addresses (Zod 4 top-level formats)
const ipv4 = v.ipv4()
const ipv6 = v.ipv6()

// Combining validators
const password = v.string()
  .min(8)
  .max(100)
  .regex(/[A-Z]/, "Must contain uppercase")
  .regex(/[0-9]/, "Must contain number")`,
    lang: 'typescript',
    tips: [
      'Use .trim() to remove whitespace before validation',
      'Chain multiple validators for complex requirements',
      'Check methods accept a custom message string or { message }',
    ],
  },
  number: {
    title: 'Number Validation',
    description: 'Number validators with min, max, integer, and more.',
    code: `import { v } from "@oxog/vld"

// Basic number
const num = v.number()

// Integer only
const int = v.number().int()

// Positive/Negative
const positive = v.number().positive()
const negative = v.number().negative()
const nonnegative = v.number().nonnegative()

// Range constraints
const age = v.number().int().min(0).max(120)
const percentage = v.number().min(0).max(100)

// Greater/Less than
const gt = v.number().gt(0)   // > 0
const gte = v.number().gte(0) // >= 0
const lt = v.number().lt(100) // < 100
const lte = v.number().lte(100) // <= 100

// Finite only (no Infinity)
const finite = v.number().finite()

// Safe integers
const safe = v.number().safe()

// Multiple of
const even = v.number().multipleOf(2)

// Combining
const price = v.number()
  .positive()
  .finite()
  .multipleOf(0.01) // Cents precision`,
    lang: 'typescript',
  },
  boolean: {
    title: 'Boolean Validation',
    description: 'Boolean type, Zod-style coercion, and string booleans.',
    code: `import { v } from "@oxog/vld"

// Basic boolean
const bool = v.boolean()

// Coercion uses Boolean(input), exactly like Zod:
const coercedBool = v.coerce.boolean()
coercedBool.parse(1)       // true
coercedBool.parse(0)       // false
coercedBool.parse("")      // false
coercedBool.parse("false") // true - any non-empty string is truthy

// For "true"/"false"-style strings use stringbool()
const flag = v.stringbool()
flag.parse("false") // false
flag.parse("yes")   // true

// Usage examples
const schema = v.object({
  isActive: v.boolean(),
  acceptTerms: v.boolean(),
  newsletter: v.boolean().default(false),
})

// With literal values
const trueOnly = v.literal(true)
const falseOnly = v.literal(false)`,
    lang: 'typescript',
  },
  date: {
    title: 'Date Validation',
    description: 'Date validation with range constraints.',
    code: `import { v } from "@oxog/vld"

// Basic date - Date instances only, like Zod
const date = v.date()
date.safeParse("2024-01-15").success // false

// From strings / numbers (Date-constructor coercion)
const coercedDate = v.coerce.date()

// Range constraints
const pastDate = v.date().max(new Date())
const futureDate = v.date().min(new Date())

// Date range
const validDate = v.date()
  .min(new Date("2020-01-01"))
  .max(new Date("2030-12-31"))

// Usage example
const schema = v.object({
  birthDate: v.coerce.date().max(new Date()),
  appointmentDate: v.coerce.date().min(new Date()),
})`,
    lang: 'typescript',
  },
  bigint: {
    title: 'BigInt Validation',
    description: 'BigInt validation for large integers.',
    code: `import { v } from "@oxog/vld"

// Basic bigint
const big = v.bigint()

// With coercion
const coercedBigInt = v.coerce.bigint()
coercedBigInt.parse("123") // 123n

// Range constraints
const positive = v.bigint().positive()
const negative = v.bigint().negative()
const min = v.bigint().min(0n)
const max = v.bigint().max(1000000000000n)

// Usage
const schema = v.object({
  userId: v.bigint().positive(),
  balance: v.bigint().nonnegative(),
})`,
    lang: 'typescript',
  },
  array: {
    title: 'Array Validation',
    description: 'Array validation with element type and length constraints.',
    code: `import { v } from "@oxog/vld"

// Basic array
const strings = v.array(v.string())
const numbers = v.array(v.number())

// Length constraints
const tags = v.array(v.string())
  .min(1, "At least one tag required")
  .max(10, "Maximum 10 tags")

// Exact length
const coordinates = v.array(v.number()).length(2)

// Non-empty array
const items = v.array(v.string()).nonempty()

// Nested arrays
const matrix = v.array(v.array(v.number()))

// Array of objects
const users = v.array(v.object({
  id: v.number(),
  name: v.string(),
}))

// Complex example
const orderSchema = v.object({
  items: v.array(v.object({
    productId: v.string().uuid(),
    quantity: v.number().int().positive(),
    price: v.number().positive(),
  })).min(1),
  tags: v.array(v.string()).max(5).optional(),
})`,
    lang: 'typescript',
  },
  object: {
    title: 'Object Validation',
    description: 'Object validation with shape definition and modifiers.',
    code: `import { v } from "@oxog/vld"

// Basic object
const user = v.object({
  name: v.string(),
  email: v.string().email(),
})

// Optional fields
const profile = v.object({
  name: v.string(),
  bio: v.string().optional(),
  website: v.string().url().optional(),
})

// Partial (all fields optional)
const updateUser = user.partial()

// Pick specific fields
const nameOnly = user.pick({ name: true })

// Omit specific fields
const withoutEmail = user.omit({ email: true })

// Extend objects
const userWithAge = user.extend({
  age: v.number().int().positive(),
})

// Strict mode (no extra properties)
const strict = v.object({
  name: v.string(),
}).strict()

// Passthrough (allow extra properties)
const loose = v.object({
  name: v.string(),
}).passthrough()`,
    lang: 'typescript',
  },
  record: {
    title: 'Record Validation',
    description: 'Record type for dynamic key-value pairs.',
    code: `import { v } from "@oxog/vld"

// Basic record (string keys)
const dict = v.record(v.string(), v.unknown())

// Record with string values
const stringDict = v.record(v.string(), v.string())

// Record with number values
const scores = v.record(v.string(), v.number())

// Record with enum keys
const roles = v.record(
  v.enum(["admin", "user", "guest"]),
  v.boolean()
)

// Record with complex values
const userMap = v.record(
  v.string(), // user ID
  v.object({
    name: v.string(),
    email: v.string().email(),
  })
)`,
    lang: 'typescript',
  },
  tuple: {
    title: 'Tuple Validation',
    description: 'Fixed-length arrays with specific types at each position.',
    code: `import { v } from "@oxog/vld"

// Basic tuple (Zod array form; the variadic form also works)
const point = v.tuple([v.number(), v.number()])

// Mixed types
const userTuple = v.tuple([
  v.string(), // name
  v.number(), // age
  v.boolean(), // isActive
])

// With rest elements
const args = v.tuple([v.string()]).rest(v.number())
args.parse(["sum", 1, 2, 3]) // ["sum", 1, 2, 3]

// RGB color
const rgb = v.tuple([
  v.number().int().min(0).max(255),
  v.number().int().min(0).max(255),
  v.number().int().min(0).max(255),
])

// Usage
const coordinates: [number, number] = point.parse([10, 20])`,
    lang: 'typescript',
  },
  enum: {
    title: 'Enum Validation',
    description: 'Enum types for a fixed set of values.',
    code: `import { v } from "@oxog/vld"

// String enum (Zod array form; v.enum("a", "b") is also accepted)
const Role = v.enum(["admin", "user", "guest"])
type Role = v.infer<typeof Role> // "admin" | "user" | "guest"

// Get enum values
const roles = Role.options // ["admin", "user", "guest"]

// Native enum support
enum Status {
  Active = "active",
  Inactive = "inactive",
  Pending = "pending",
}
const statusSchema = v.nativeEnum(Status)

// Usage with objects
const userSchema = v.object({
  name: v.string(),
  role: v.enum(["admin", "user", "guest"]),
  status: v.nativeEnum(Status),
})`,
    lang: 'typescript',
  },
  union: {
    title: 'Union Types',
    description: 'Union types for values that can be one of several types.',
    code: `import { v } from "@oxog/vld"

// Basic union
const stringOrNumber = v.union([v.string(), v.number()])

// Nullable (value or null)
const nullableString = v.string().nullable()

// Optional (value or undefined)
const optionalNumber = v.number().optional()

// Nullish (value, null, or undefined)
const nullishBoolean = v.boolean().nullish()

// Discriminated union (recommended for objects)
const shape = v.discriminatedUnion("type", [
  v.object({ type: v.literal("circle"), radius: v.number() }),
  v.object({ type: v.literal("square"), size: v.number() }),
  v.object({ type: v.literal("rectangle"), width: v.number(), height: v.number() }),
])

// Intersection (two schemas, as in Zod)
const hasName = v.object({ name: v.string() })
const hasAge = v.object({ age: v.number() })
const person = v.intersection(hasName, hasAge)
person.parse({ name: "Ada", age: 36 }) // { name: "Ada", age: 36 }`,
    lang: 'typescript',
  },
  codecs: {
    title: 'Codecs',
    description: 'Bidirectional data transformation with decode/encode. The built-in codecs are exported from the package root and from @oxog/vld/codecs.',
    code: `import {
  v,
  stringToNumber,
  stringToBigInt,
  stringToBoolean,
  isoDatetimeToDate,
  jsonCodec,
  base64ToBytes,
  jwtPayload,
} from "@oxog/vld"

// String to Number
stringToNumber.decode("123")    // 123
stringToNumber.encode(123)      // "123"

// String to BigInt
stringToBigInt.decode("9007199254740993")  // 9007199254740993n

// String to Boolean
stringToBoolean.decode("true")  // true
stringToBoolean.decode("1")     // true

// ISO DateTime to Date
isoDatetimeToDate.decode("2024-01-15T10:30:00Z")  // Date object

// JSON string parsing, validated against a schema
const userJson = jsonCodec(v.object({ name: v.string() }))
userJson.decode('{"name":"John"}')  // { name: "John" }

// Base64 <-> bytes
const bytes = base64ToBytes.decode("SGVsbG8=")  // Uint8Array [72, 101, 108, 108, 111]
base64ToBytes.encode(bytes)                     // "SGVsbG8="

// JWT payload extraction (no signature check)
const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig"
jwtPayload().decode(token)  // { sub: "123" }

// Custom codec
const csv = v.codec(v.string(), v.array(v.string()), {
  decode: (s) => s.split(","),
  encode: (list) => list.join(","),
})
csv.decode("a,b") // ["a", "b"]`,
    lang: 'typescript',
    tips: [
      'Codecs are bidirectional - decode and encode',
      'jsonCodec(), base64Json() and jwtPayload() are factories that take an optional schema',
      'Create custom codecs with v.codec(inputSchema, outputSchema, { decode, encode })',
    ],
  },
  transformations: {
    title: 'Transformations',
    description: 'Transform validated data into different shapes.',
    code: `import { v } from "@oxog/vld"

// Basic transform
const toNumber = v.string().transform((s) => parseInt(s, 10))

// Transform with validation
const percentage = v.string()
  .transform((s) => parseFloat(s))
  .refine((n) => n >= 0 && n <= 100, "Must be 0-100")

// Chain transforms
const trimAndLower = v.string()
  .transform((s) => s.trim())
  .transform((s) => s.toLowerCase())

// Default values
const withDefault = v.string().default("anonymous")

// Catch (provide fallback on error)
const safeNumber = v.number().catch(0)
safeNumber.parse("oops") // 0

// Preprocess (transform before validation)
const preprocessed = v.preprocess(
  (val) => String(val).trim(),
  v.string().min(1)
)

// Complex transforms
const userInput = v.object({
  name: v.string().trim(),
  email: v.string().toLowerCase().email(),
  birthDate: v.string().transform((s) => new Date(s)),
})`,
    lang: 'typescript',
  },
  refinements: {
    title: 'Refinements',
    description: 'Add custom validation logic to any schema.',
    code: `import { v } from "@oxog/vld"

// Basic refinement
const nonEmpty = v.string().refine(
  (s) => s.length > 0,
  "String must not be empty"
)

// Multiple refinements
const password = v.string()
  .min(8)
  .refine((s) => /[A-Z]/.test(s), "Must contain uppercase")
  .refine((s) => /[a-z]/.test(s), "Must contain lowercase")
  .refine((s) => /[0-9]/.test(s), "Must contain number")

// Cross-field validation with superRefine
const form = v.object({
  password: v.string().min(8),
  confirmPassword: v.string(),
}).superRefine((data, ctx) => {
  if (data.password !== data.confirmPassword) {
    ctx.addIssue({
      code: "custom",
      path: ["confirmPassword"],
      message: "Passwords must match",
    })
  }
})

// Async refinement (use parseAsync / safeParseAsync)
const takenNames = new Set(["admin", "root"])
const checkUsernameExists = async (name: string) => takenNames.has(name)

const uniqueUsername = v.string().refine(
  async (username) => !(await checkUsernameExists(username)),
  "Username already taken"
)
await uniqueUsername.safeParseAsync("admin") // { success: false, ... }`,
    lang: 'typescript',
  },
  coercion: {
    title: 'Type Coercion',
    description: 'Convert input values with the JavaScript constructors before validating, like z.coerce.',
    code: `import { v } from "@oxog/vld"

// Coerce to string - String(input)
const str = v.coerce.string()
str.parse(123)       // "123"
str.parse(true)      // "true"

// Coerce to number - Number(input)
const num = v.coerce.number()
num.parse("123")     // 123
num.parse("12.5")    // 12.5
num.parse(true)      // 1

// Coerce to boolean - Boolean(input)
const bool = v.coerce.boolean()
bool.parse("true")   // true
bool.parse("false")  // true  (non-empty string)
bool.parse(1)        // true
bool.parse(0)        // false

// Coerce to date - new Date(input)
const date = v.coerce.date()
date.parse("2024-01-15")  // Date
date.parse(1705276800000) // Date from timestamp

// Usage in schemas
const apiInput = v.object({
  id: v.coerce.number().int().positive(),
  active: v.stringbool(),            // "true"/"false", "1"/"0", "yes"/"no", ...
  createdAt: v.coerce.date(),
})`,
    lang: 'typescript',
    tips: [
      'Coercion is useful for API inputs (query params, form data)',
      'Coercion happens before validation',
      'v.coerce.boolean() turns every non-empty string into true; use v.stringbool() for "false"/"0" strings',
    ],
  },
  errors: {
    title: 'Error Handling',
    description: 'VLD provides multiple error formatting options.',
    code: `import { v, prettifyError, flattenError, treeifyError } from "@oxog/vld"

const schema = v.object({
  name: v.string().min(2),
  email: v.string().email(),
  age: v.number().int().positive(),
})

const result = schema.safeParse({
  name: "J",
  email: "invalid",
  age: -5,
})

if (!result.success) {
  // 1. Raw error issues
  console.log(result.error.issues)

  // 2. Prettified (human-readable)
  console.log(prettifyError(result.error))
  // ✖ Invalid field "name": String must be at least 2 characters
  //   → at name
  // ✖ Invalid field "email": Invalid email address
  //   → at email
  // ✖ Invalid field "age": Number must be positive
  //   → at age

  // 3. Flattened (for forms)
  console.log(flattenError(result.error))
  // { formErrors: [], fieldErrors: { name: [...], email: [...], age: [...] } }

  // 4. Tree structure (for nested objects)
  console.log(treeifyError(result.error))
}`,
    lang: 'typescript',
    tips: [
      'Use flattenError() for form validation',
      'Use prettifyError() for console output',
      'Use treeifyError() for complex nested errors',
    ],
  },
  'result-pattern': {
    title: 'Result Pattern',
    description: 'Functional error handling with Ok/Err results: { success: true, data } or { success: false, error }.',
    code: `import { Ok, Err, match, tryCatch, map, flatMap, unwrapOr, all, isOk } from "@oxog/vld"
import type { Result } from "@oxog/vld"

// Create results explicitly
const success = Ok(42)
const failure = Err(new Error("Something went wrong"))

// tryCatch - Wrap operations that might throw
const jsonString = '{"name":"Ada","id":7}'
const result: Result<{ name?: string; id?: number }, Error> =
  tryCatch(() => JSON.parse(jsonString))

// match - Handle both cases
const name = match(result, {
  ok: (data) => data.name ?? "Anonymous",
  err: () => "default",
})

// map - Transform success values
const doubled = map(Ok(21), (x) => x * 2) // Ok(42)

// flatMap - Chain operations that return a Result
const id = flatMap(result, (data) =>
  data.id !== undefined ? Ok(data.id) : Err(new Error("No ID"))
)

// unwrapOr - Get value with fallback
const value = unwrapOr(id, -1) // 7

// all - Combine multiple results
const results = all([Ok(1), Ok(2), Ok(3)])
// Ok([1, 2, 3]) if all succeed

// isOk - Type guard
if (isOk(result)) {
  console.log(result.data)
}`,
    lang: 'typescript',
    tips: [
      'Use match() to handle both branches',
      'tryCatch() is handy around JSON.parse; tryCatchAsync() wraps promises',
      'Chain operations with map() and flatMap()',
    ],
  },
  'plugin-system': {
    title: 'Plugin System',
    description: 'A kernel that registers named validator factories, transforms and codecs from plugins. It is a registry: schema.parse() does not consult the kernel or run plugin hooks.',
    code: `import { v, definePlugin, createVldKernel } from "@oxog/vld"

// Define a plugin
const myPlugin = definePlugin({
  name: "my-validation-plugin",
  version: "1.0.0",

  // Named validator factories
  validators: {
    phone: () => v.string().regex(/^\\+?[1-9]\\d{1,14}$/),
    username: () => v.string().min(3).max(20).regex(/^[a-z0-9_]+$/),
  },

  // Named transforms
  transforms: {
    slugify: () => (s: unknown) => String(s).toLowerCase().replace(/\\s+/g, "-"),
  },
})

// Create an isolated kernel with the plugin installed
const kernel = createVldKernel({ plugins: [myPlugin] })

// Look up registered validators
const phoneSchema = kernel.getValidator("phone")
phoneSchema?.safeParse("+1234567890").success // true

kernel.hasPlugin("my-validation-plugin") // true`,
    lang: 'typescript',
    tips: [
      'createVldKernel() returns an isolated instance; usePlugin() installs into the shared kernel from getVldKernel()',
      'Plugin hooks (onBeforeParse, onAfterParse, ...) run only when you call kernel.executeBeforeParse() / executeAfterParse() yourself',
    ],
  },
  'event-emitter': {
    title: 'Event Emitter',
    description: 'A small typed event emitter. VLD schemas do not emit events while parsing; the emitter is a utility you wire up yourself, and VldEvents describes payload shapes you can reuse.',
    code: `import { v, createEmitter } from "@oxog/vld"

type AppEvents = {
  "user:validated": { id: string }
  "user:rejected": { issues: number }
}

const emitter = createEmitter<AppEvents>()

// Listen (returns an unsubscribe function)
const unsubscribe = emitter.on("user:rejected", ({ issues }) => {
  console.warn(\`rejected with \${issues} issue(s)\`)
})

// One-time listener
emitter.once("user:validated", ({ id }) => {
  console.log("first valid user:", id)
})

// Emit from your own validation code
const User = v.object({ id: v.string() })
const result = User.safeParse({ id: 1 })
if (result.success) {
  emitter.emit("user:validated", { id: result.data.id })
} else {
  emitter.emit("user:rejected", { issues: result.error.issues.length })
}

unsubscribe() // Remove the listener`,
    lang: 'typescript',
    tips: [
      'Use once() for one-time event handlers',
      'Call the returned function to unsubscribe',
      'createEventBus() adds createScope() for listeners you dispose together',
    ],
  },
  'logger': {
    title: 'Logger',
    description: 'A standalone leveled logger. Validators do not log on their own; use it in your own code.',
    code: `import {
  createLogger,
  initLogger,
  getLogger,
  setLogLevel,
  enableDebug,
  disableLogging,
} from "@oxog/vld"

// Create a custom logger
const logger = createLogger({
  name: "app",
  level: "debug", // "debug" | "info" | "warn" | "error" | "silent"
  handler: (entry) => {
    console.log(\`[\${entry.level}] \${entry.message}\`, entry.data)
  },
})

logger.debug("Validation started", { schema: "user" })
logger.info("Processing data", { count: 100 })
logger.warn("Deprecated feature used")
logger.error("Validation failed", { issues: 3 })

// Global logger
initLogger({ level: "info" })
getLogger()?.info("hello")

setLogLevel("warn") // global logger: only warn and error
enableDebug()       // global logger: level "debug"
disableLogging()    // global logger: level "silent"`,
    lang: 'typescript',
    tips: [
      'Custom handlers receive { level, message, data, timestamp, name }',
      'logger.child("name") creates a named child logger',
    ],
  },
  localization: {
    title: 'Localization',
    description: 'VLD ships 68 locale modules - every locale code Zod 4.6.7 has, plus extras such as af, es-MX and sw.',
    code: `import { v, setLocale, getLocale, getSupportedLocales } from "@oxog/vld"

// Set global locale
setLocale("tr") // Turkish
setLocale("de") // German
setLocale("ja") // Japanese

// Get current locale
const currentLocale = getLocale() // "ja"

// Supported locale codes
getSupportedLocales() // ["en", "tr", "es", "fr", "de", ...]

// Example with Turkish locale
setLocale("tr")
const result = v.string().email().safeParse("invalid")
if (!result.success) {
  result.error.issues[0].message // "Geçersiz e-posta adresi"
}`,
    lang: 'typescript',
    tips: [
      'setLocale() affects all subsequent validations',
      'setLocaleAsync() loads a locale lazily from @oxog/vld/locales/lazy',
    ],
  },
  'custom-messages': {
    title: 'Custom Error Messages',
    description: 'Override default error messages per check, or the type message of a primitive schema (Zod factory params).',
    code: `import { v } from "@oxog/vld"

// Inline custom messages
const username = v.string()
  .min(3, "Username must be at least 3 characters")
  .max(20, "Username cannot exceed 20 characters")

// Object format
const email = v.string().email({
  message: "Please enter a valid email address",
})

// Zod 4 "error" key
const age = v.number().min(18, { error: "You must be at least 18 years old" })

// Refinement messages
const password = v.string()
  .min(8, "Password must be at least 8 characters")
  .refine(
    (s) => /[A-Z]/.test(s),
    "Password must contain at least one uppercase letter"
  )

// Messages on nested checks
const form = v.object({
  name: v.string().min(1, "Name is required"),
  email: v.string().email({ message: "Invalid email format" }),
})

// Factory-level params: the schema's own type message (since 3.4.1)
const title = v.string({ error: "Title must be text" })
const count = v.number("Count must be a number")

// A function receives the issue, including the input (since 3.4.1)
const name = v.string({
  error: (iss) => (iss.input === undefined ? "Name is required" : "Name must be text"),
})
const adult = v.number().min(18, { error: (iss) => \`Must be at least \${iss.minimum}\` })`,
    lang: 'typescript',
    tips: [
      'v.string(), v.number(), v.boolean(), v.bigint() and v.date() take a message string or { error } / { message } for their invalid_type issue',
      'A message function receives the issue (code, minimum / maximum, inclusive, format, input, ...); returning undefined keeps the default message, and a function that throws falls back to the default instead of failing the parse',
    ],
  },
}

export function DocsPage() {
  const [activeSection, setActiveSection] = useState('introduction')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['Getting Started']))

  const content = docContent[activeSection] || {
    title: activeSection.replace(/-/g, ' '),
    description: 'Documentation coming soon.',
    code: '// Coming soon',
    lang: 'typescript',
  }

  const toggleSection = (title: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev)
      if (next.has(title)) {
        next.delete(title)
      } else {
        next.add(title)
      }
      return next
    })
  }

  const filteredSections = sidebarSections.map(section => ({
    ...section,
    items: section.items.filter(item =>
      item.title.toLowerCase().includes(searchQuery.toLowerCase())
    ),
  })).filter(section => section.items.length > 0)

  return (
    <div className="min-h-screen">
      <div className="container-wide py-8">
        <div className="flex gap-8">
          {/* Sidebar */}
          <aside className="hidden lg:block w-64 shrink-0">
            <div className="sticky top-24 space-y-4 max-h-[calc(100vh-8rem)] overflow-y-auto hide-scrollbar pr-4">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search docs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-vld-primary/50"
                />
              </div>

              {/* Navigation */}
              <nav className="space-y-2">
                {filteredSections.map((section) => {
                  const isExpanded = expandedSections.has(section.title)
                  const Icon = section.icon

                  return (
                    <div key={section.title}>
                      <button
                        onClick={() => toggleSection(section.title)}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition-colors"
                      >
                        <Icon className="w-4 h-4" />
                        <span className="flex-1 text-left">{section.title}</span>
                        <ChevronRight className={cn(
                          'w-4 h-4 transition-transform',
                          isExpanded && 'rotate-90'
                        )} />
                      </button>

                      {isExpanded && (
                        <ul className="mt-1 ml-6 space-y-1">
                          {section.items.map((item) => (
                            <li key={item.slug}>
                              <button
                                onClick={() => setActiveSection(item.slug)}
                                className={cn(
                                  'w-full text-left px-3 py-1.5 rounded-md text-sm transition-colors',
                                  activeSection === item.slug
                                    ? 'bg-vld-primary/10 text-vld-primary font-medium'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                                )}
                              >
                                {item.title}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )
                })}
              </nav>
            </div>
          </aside>

          {/* Main Content */}
          <main className="flex-1 min-w-0 max-w-4xl">
            {/* Mobile Navigation */}
            <div className="lg:hidden mb-6">
              <select
                value={activeSection}
                onChange={(e) => setActiveSection(e.target.value)}
                className="w-full p-3 rounded-lg border border-border bg-card text-sm"
              >
                {sidebarSections.map((section) => (
                  <optgroup key={section.title} label={section.title}>
                    {section.items.map((item) => (
                      <option key={item.slug} value={item.slug}>
                        {item.title}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            {/* Header */}
            <div className="mb-8">
              <h1 className="font-display text-3xl lg:text-4xl font-bold mb-4">
                {content.title}
              </h1>
              <p className="text-lg text-muted-foreground leading-relaxed">
                {content.description}
              </p>
            </div>

            {/* Tips */}
            {content.tips && content.tips.length > 0 && (
              <div className="mb-8 p-4 rounded-xl bg-vld-primary/5 border border-vld-primary/20">
                <div className="flex items-center gap-2 mb-3">
                  <AlertCircle className="w-4 h-4 text-vld-primary" />
                  <h3 className="text-sm font-semibold text-vld-primary">Tips</h3>
                </div>
                <ul className="space-y-2">
                  {content.tips.map((tip, i) => (
                    <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                      <span className="text-vld-primary mt-0.5">•</span>
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Code Block */}
            <CodeBlock
              code={content.code}
              language={content.lang}
              filename={content.lang === 'bash' ? 'terminal' : `${activeSection}.ts`}
              showLineNumbers
            />

            {/* Navigation */}
            <div className="flex justify-between mt-10 pt-8 border-t border-border">
              {(() => {
                const allItems = sidebarSections.flatMap((s) => s.items)
                const currentIndex = allItems.findIndex((item) => item.slug === activeSection)
                const prev = currentIndex > 0 ? allItems[currentIndex - 1] : null
                const next = currentIndex < allItems.length - 1 ? allItems[currentIndex + 1] : null
                return (
                  <>
                    {prev ? (
                      <button
                        onClick={() => setActiveSection(prev.slug)}
                        className="text-sm text-muted-foreground hover:text-vld-primary transition-colors"
                      >
                        ← {prev.title}
                      </button>
                    ) : (
                      <div />
                    )}
                    {next ? (
                      <button
                        onClick={() => setActiveSection(next.slug)}
                        className="text-sm text-muted-foreground hover:text-vld-primary transition-colors"
                      >
                        {next.title} →
                      </button>
                    ) : (
                      <div />
                    )}
                  </>
                )
              })()}
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
