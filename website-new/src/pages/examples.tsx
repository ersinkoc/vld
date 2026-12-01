import { useState } from 'react'
import { CodeBlock } from '@/components/ui/code-block'
import { cn } from '@/lib/utils'
import { User, ShoppingCart, Lock, Database, Globe, Server, Zap, Shield, Binary, Repeat, Sparkles } from 'lucide-react'

const examples = [
  {
    id: 'user-registration',
    title: 'User Registration',
    description: 'Complete form validation',
    icon: User,
    code: `import { v, flattenError } from "@oxog/vld"

// Define a comprehensive user registration schema
const registrationSchema = v.object({
  username: v.string()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username cannot exceed 20 characters")
    .regex(/^[a-z0-9_]+$/, "Only lowercase letters, numbers, and underscores"),

  email: v.string().email("Please enter a valid email"),

  password: v.string()
    .min(8, "Password must be at least 8 characters")
    .refine(
      (p) => /[A-Z]/.test(p) && /[0-9]/.test(p),
      "Password must contain uppercase letter and number"
    ),

  confirmPassword: v.string(),

  age: v.number().int().min(18, "You must be at least 18"),

  acceptTerms: v.boolean().refine(
    (val) => val === true,
    "You must accept the terms"
  ),
}).superRefine((data, ctx) => {
  if (data.password !== data.confirmPassword) {
    ctx.addIssue({
      code: "custom",
      path: ["confirmPassword"],
      message: "Passwords do not match",
    })
  }
})

// Infer TypeScript type
type Registration = v.infer<typeof registrationSchema>

// Usage in form handler
function handleSubmit(formData: unknown) {
  const result = registrationSchema.safeParse(formData)

  if (!result.success) {
    // Get flattened errors for form display
    const { fieldErrors } = flattenError(result.error)
    return { errors: fieldErrors }
  }

  // result.data is fully typed as Registration
  return { user: result.data }
}`
  },
  {
    id: 'api-validation',
    title: 'API Input/Output',
    description: 'REST API validation',
    icon: Server,
    code: `import { v } from "@oxog/vld"

// Request body validation
const createUserRequest = v.object({
  name: v.string().min(1),
  email: v.string().email(),
  role: v.enum(["admin", "user", "guest"]).default("user"),
  metadata: v.record(v.string(), v.unknown()).optional(),
})

// Query parameters (with coercion for string inputs)
const listUsersQuery = v.object({
  page: v.coerce.number().int().positive().default(1),
  limit: v.coerce.number().int().min(1).max(100).default(20),
  sort: v.enum(["name", "email", "createdAt"]).optional(),
  order: v.enum(["asc", "desc"]).default("asc"),
  search: v.string().optional(),
})

listUsersQuery.parse({ page: "2" })
// { page: 2, limit: 20, order: "asc" }

// API Response schema
const userResponse = v.object({
  id: v.string().uuid(),
  name: v.string(),
  email: v.string().email(),
  role: v.enum(["admin", "user", "guest"]),
  createdAt: v.iso.datetime(),
  updatedAt: v.iso.datetime(),
})

const paginatedResponse = v.object({
  data: v.array(userResponse),
  meta: v.object({
    total: v.number().int().nonnegative(),
    page: v.number().int().positive(),
    limit: v.number().int().positive(),
    totalPages: v.number().int().nonnegative(),
  }),
})

// Framework-agnostic body validation helper
function validateBody<T>(schema: v.ZodType<T, any, unknown>, body: unknown) {
  const result = schema.safeParse(body)
  return result.success
    ? { status: 200, body: result.data }
    : { status: 400, body: { errors: result.error.issues } }
}

validateBody(createUserRequest, { name: "Ada", email: "ada@example.com" })
// { status: 200, body: { name: "Ada", email: "ada@example.com", role: "user" } }`
  },
  {
    id: 'ecommerce',
    title: 'E-Commerce',
    description: 'Shopping cart & orders',
    icon: ShoppingCart,
    code: `import { v } from "@oxog/vld"

// Product schema
const productSchema = v.object({
  id: v.string().uuid(),
  name: v.string().min(1).max(200),
  description: v.string().max(5000).optional(),
  price: v.number().positive(),
  currency: v.enum(["USD", "EUR", "GBP", "TRY"]),
  stock: v.number().int().nonnegative(),
  categories: v.array(v.string()).min(1),
  images: v.array(v.string().url()).max(10),
  metadata: v.record(v.string(), v.unknown()).optional(),
})

// Cart item with computed total
const cartItemSchema = v.object({
  product: productSchema.pick({ id: true, name: true, price: true, currency: true }),
  quantity: v.number().int().min(1).max(99),
})

// Shopping cart
const cartSchema = v.object({
  id: v.string().uuid(),
  userId: v.string().uuid().optional(), // Optional for guest checkout
  items: v.array(cartItemSchema),
  couponCode: v.string().optional(),
  notes: v.string().max(500).optional(),
}).refine(
  (cart) => cart.items.length > 0,
  "Cart cannot be empty"
)

// Shipping address
const addressSchema = v.object({
  firstName: v.string().min(1),
  lastName: v.string().min(1),
  street: v.string().min(1),
  city: v.string().min(1),
  state: v.string().optional(),
  postalCode: v.string(),
  country: v.string().length(2), // ISO country code
  phone: v.string().optional(),
})

// Order schema
const orderSchema = v.object({
  cart: cartSchema,
  shippingAddress: addressSchema,
  billingAddress: addressSchema.optional(), // Same as shipping if not provided
  paymentMethod: v.discriminatedUnion("type", [
    v.object({
      type: v.literal("card"),
      cardToken: v.string(),
      saveCard: v.boolean().default(false),
    }),
    v.object({
      type: v.literal("paypal"),
      paypalOrderId: v.string(),
    }),
    v.object({
      type: v.literal("bank_transfer"),
      bankReference: v.string().optional(),
    }),
  ]),
})

type Order = v.infer<typeof orderSchema>`
  },
  {
    id: 'dropin-zod',
    title: 'Zod → VLD Drop-in',
    description: 'Change the import line; 3.31x faster safeParse vs Zod 4.6.7 in the drop-in benchmark',
    icon: Repeat,
    code: `// BEFORE (Zod)
//   import { z } from "zod"

// AFTER (VLD) - change the import line
import { z } from "@oxog/vld"
// or opt into the V2 classes used by the drop-in benchmark:
//   import { vV2 as z } from "@oxog/vld"

const UserSchema = z.object({
  name: z.string().min(1),
  age:  z.number().int().positive(),
  role: z.enum(["admin", "user"]),
  tags: z.array(z.string()).min(1).max(100),
})

type User = z.infer<typeof UserSchema>

const u = UserSchema.safeParse({ name: "", age: 36, role: "admin", tags: ["x"] })
if (!u.success) {
  // Errors are ZodError-shaped: .issues, .format() and .flatten()
  console.log(u.error.issues[0].path) // ["name"]
  console.log(u.error.flatten().fieldErrors.name)
}

// Differences from Zod 4.6.7 to check before switching:
// - default English message text differs for many checks
//   (e.g. "String must be at least 1 characters", object fields prefixed
//   with: Invalid field "name": ...)
// - z.string({ error: "..." }) factory params are not supported
// - error-map functions ({ error: (iss) => ... }) do not receive the issue
//
// Speed: benchmarks/dropin-vs-zod.cjs builds the same 10 schemas in both
// libraries and checks they accept/reject the same inputs before timing
// 1M safeParse calls; see the Benchmarks page for the measured figures.`
  },
  {
    id: 'auth-jwt',
    title: 'Authentication',
    description: 'JWT & session validation',
    icon: Lock,
    code: `import { v, jwtPayload } from "@oxog/vld"

// JWT payload schema
const jwtPayloadSchema = v.object({
  sub: v.string(), // Subject (user ID)
  email: v.string().email(),
  name: v.string(),
  roles: v.array(v.enum(["admin", "user", "moderator"])),
  permissions: v.array(v.string()).optional(),
  iat: v.number().int(), // Issued at
  exp: v.number().int(), // Expiration
  iss: v.string().optional(), // Issuer
  aud: v.union([v.string(), v.array(v.string())]).optional(), // Audience
})

type JwtPayload = v.infer<typeof jwtPayloadSchema>

// Decode the payload segment and validate it.
// NOTE: this does not verify the signature - do that with your JWT library first.
const tokenPayload = jwtPayload(jwtPayloadSchema)

function readToken(token: string): JwtPayload | null {
  const result = v.safeDecode(tokenPayload, token)

  if (!result.success) {
    console.error("Invalid token payload:", result.error.issues)
    return null
  }

  // Check expiration
  if (result.data.exp < Date.now() / 1000) {
    console.error("Token expired")
    return null
  }

  return result.data
}

// Login request schema
const loginSchema = v.object({
  email: v.string().email(),
  password: v.string().min(1),
  rememberMe: v.boolean().default(false),
})

// OAuth callback schema
const oauthCallbackSchema = v.object({
  code: v.string(),
  state: v.string(),
  provider: v.enum(["google", "github", "microsoft"]),
})

// Session schema for server-side storage
const sessionSchema = v.object({
  id: v.string().uuid(),
  userId: v.string().uuid(),
  userAgent: v.string(),
  ipAddress: v.union([v.ipv4(), v.ipv6()]),
  createdAt: v.date(),
  expiresAt: v.date(),
  data: v.record(v.string(), v.unknown()).optional(),
})`
  },
  {
    id: 'discriminated-union',
    title: 'Discriminated Unions',
    description: 'Type-safe event handling',
    icon: Zap,
    code: `import { v } from "@oxog/vld"

// Event system with discriminated unions: the "type" field picks the
// option, and TypeScript narrows on it

const eventSchema = v.discriminatedUnion("type", [
  // User events
  v.object({
    type: v.literal("user.created"),
    userId: v.string().uuid(),
    email: v.string().email(),
    timestamp: v.string().datetime(),
  }),
  v.object({
    type: v.literal("user.updated"),
    userId: v.string().uuid(),
    changes: v.record(v.string(), v.unknown()),
    timestamp: v.string().datetime(),
  }),
  v.object({
    type: v.literal("user.deleted"),
    userId: v.string().uuid(),
    timestamp: v.string().datetime(),
  }),

  // Order events
  v.object({
    type: v.literal("order.placed"),
    orderId: v.string().uuid(),
    userId: v.string().uuid(),
    total: v.number().positive(),
    currency: v.string(),
    items: v.array(v.object({
      productId: v.string(),
      quantity: v.number().int().positive(),
    })),
    timestamp: v.string().datetime(),
  }),
  v.object({
    type: v.literal("order.shipped"),
    orderId: v.string().uuid(),
    trackingNumber: v.string(),
    carrier: v.string(),
    timestamp: v.string().datetime(),
  }),
  v.object({
    type: v.literal("order.delivered"),
    orderId: v.string().uuid(),
    signature: v.string().optional(),
    timestamp: v.string().datetime(),
  }),
])

type Event = v.infer<typeof eventSchema>

// Type-safe event handler
function handleEvent(event: Event) {
  switch (event.type) {
    case "user.created":
      // TypeScript knows: event.userId, event.email
      console.log(\`New user: \${event.email}\`)
      break
    case "order.placed":
      // TypeScript knows: event.orderId, event.total, event.items
      console.log(\`Order \${event.orderId}: \${event.total}\`)
      break
    case "order.shipped":
      // TypeScript knows: event.trackingNumber, event.carrier
      console.log(\`Shipped via \${event.carrier}: \${event.trackingNumber}\`)
      break
    // ... other cases
  }
}

// Webhook validation
function handleWebhook(payload: unknown) {
  const result = eventSchema.safeParse(payload)
  if (result.success) {
    handleEvent(result.data)
  }
}`
  },
  {
    id: 'codecs',
    title: 'Codecs',
    description: 'Bidirectional data transformation',
    icon: Repeat,
    code: `import {
  v,
  stringToNumber,
  isoDatetimeToDate,
  epochSecondsToDate,
  jsonCodec,
  base64Json,
  stringToHttpURL,
  base64ToBytes,
  hexToBytes,
  jwtPayload,
} from "@oxog/vld"

// String to Number codec
console.log(stringToNumber.decode("123"))    // 123
console.log(stringToNumber.encode(123))      // "123"

// Date codecs
const date = isoDatetimeToDate.decode("2024-01-15T10:30:00Z")
console.log(date instanceof Date)            // true

const date2 = epochSecondsToDate.decode(1705315800) // 2024-01-15T10:50:00.000Z

// JSON codec with schema validation
const userJsonCodec = jsonCodec(v.object({
  name: v.string(),
  age: v.number(),
}))

const jsonString = '{"name":"John","age":30}'
const user = userJsonCodec.decode(jsonString)  // { name: "John", age: 30 }
const back = userJsonCodec.encode(user)        // '{"name":"John","age":30}'

// Base64 JSON (useful for cookies/tokens)
const base64JsonCodec = base64Json(v.object({
  userId: v.string(),
  permissions: v.array(v.string()),
}))
const cookie = base64JsonCodec.encode({ userId: "u1", permissions: ["read"] })

// URL codec
const url = stringToHttpURL.decode("https://api.example.com/users")
console.log(url.hostname)  // "api.example.com"

// Binary data codecs
const bytes = base64ToBytes.decode("SGVsbG8gV29ybGQ=")  // Uint8Array
const base64 = base64ToBytes.encode(bytes)              // "SGVsbG8gV29ybGQ="

const hexBytes = hexToBytes.decode("48656c6c6f")        // Uint8Array

// JWT payload extraction (decodes only - does not verify the signature)
const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c"
const payload = jwtPayload().decode(token)
// { sub: "1234567890", name: "John Doe", iat: 1516239022 }`
  },
  {
    id: 'recursive',
    title: 'Recursive Schemas',
    description: 'Tree structures & self-reference',
    icon: Database,
    code: `import { v, type VldBase } from "@oxog/vld"

// Category tree (self-referencing)
interface Category {
  id: string
  name: string
  children: Category[]
}

const categorySchema: VldBase<unknown, Category> = v.lazy(() =>
  v.object({
    id: v.string().uuid(),
    name: v.string().min(1),
    children: v.array(categorySchema),
  })
)

// File system structure
interface FileNode {
  name: string
  type: "file" | "folder"
  size?: number
  children?: FileNode[]
}

const fileNodeSchema: VldBase<unknown, FileNode> = v.lazy(() =>
  v.discriminatedUnion("type", [
    v.object({
      type: v.literal("file"),
      name: v.string(),
      size: v.number().int().nonnegative(),
    }),
    v.object({
      type: v.literal("folder"),
      name: v.string(),
      children: v.array(fileNodeSchema),
    }),
  ])
)

// Comment thread
interface Comment {
  id: string
  author: string
  content: string
  timestamp: string
  replies: Comment[]
}

const commentSchema: VldBase<unknown, Comment> = v.lazy(() =>
  v.object({
    id: v.string().uuid(),
    author: v.string(),
    content: v.string().min(1).max(5000),
    timestamp: v.string().datetime(),
    replies: v.array(commentSchema),
  })
)

// JSON Schema-like structure
interface JsonSchema {
  type: string
  properties?: Record<string, JsonSchema>
  items?: JsonSchema
  required?: string[]
}

const jsonSchemaSchema: VldBase<unknown, JsonSchema> = v.lazy(() =>
  v.object({
    type: v.string(),
    properties: v.record(v.string(), jsonSchemaSchema).optional(),
    items: jsonSchemaSchema.optional(),
    required: v.array(v.string()).optional(),
  })
)`
  },
  {
    id: 'llm-retry',
    title: "LLM Structured-Output Retries",
    description: 'toRetryMessage + describeSchema for model retry loops',
    icon: Sparkles,
    code: `import { v, toRetryMessage, describeSchema } from "@oxog/vld"

const invoiceSchema = v.object({
  office: v.enum(["HAM", "LYO"]),
  amount: v.number().multipleOf(0.01),
  note: v.string().min(2),
})

// Your model client (any SDK): returns the raw text of the completion
type Model = { generate(prompt: string): Promise<string> }

async function extractInvoice(model: Model, prompt: string) {
  // 1) Put the derived constraints in the first-attempt prompt
  const constraints = describeSchema(invoiceSchema)
  // /office: one of "HAM", "LYO"
  // /amount: number, rounded to 2 decimal places
  // /note: string, at least 2 characters

  const input: unknown = JSON.parse(await model.generate(prompt + "\\n" + constraints))
  const result = invoiceSchema.safeParse(input)
  if (result.success) return result.data

  // 2) On failure, send back the retry string - enum values named verbatim
  const retry = toRetryMessage(result, { input })
  // /office: must be one of "HAM", "LYO", got "HH"
  // /amount: Number must be a multiple of 0.01, got 10.333
  // /note: String must be at least 2 characters, got "x"
  const second: unknown = JSON.parse(await model.generate(prompt + "\\n" + constraints + "\\n" + retry))
  return invoiceSchema.parse(second)
}`
  },
  {
    id: 'i18n',
    title: 'Internationalization',
    description: '68 locale modules - every Zod locale code covered',
    icon: Globe,
    code: `import { v, setLocale, getLocale, prettifyError } from "@oxog/vld"

// Set locale globally
setLocale("tr") // Turkish

const schema = v.object({
  isim: v.string().min(2),
  email: v.string().email(),
  yas: v.number().int().positive(),
})

const result = schema.safeParse({
  isim: "A",
  email: "invalid",
  yas: -5,
})

if (!result.success) {
  console.log(prettifyError(result.error))
  // Output in Turkish:
  // ✖ "isim" alanı geçersiz: Metin en az 2 karakter olmalı
  //   → at isim
  // ✖ "email" alanı geçersiz: Geçersiz e-posta adresi
  //   → at email
  // ✖ "yas" alanı geçersiz: Sayı pozitif olmalı
  //   → at yas
}

// Switch to Japanese
setLocale("ja")

const result2 = v.string().email().safeParse("invalid")
if (!result2.success) {
  console.log(result2.error.issues[0].message)
  // Output: 無効なメールアドレス
}

// Some of the supported locale codes (68 locale modules in total):
const locales = [
  "en",    // English (default)
  "tr",    // Turkish - Türkçe
  "de",    // German - Deutsch
  "fr",    // French - Français
  "es",    // Spanish - Español
  "es-MX", // Spanish (Mexico)
  "pt",    // Portuguese - Português
  "pt-BR", // Portuguese (Brazil)
  "it",    // Italian - Italiano
  "nl",    // Dutch - Nederlands
  "pl",    // Polish - Polski
  "ru",    // Russian - Русский
  "ja",    // Japanese - 日本語
  "ko",    // Korean - 한국어
  "zh",    // Chinese - 中文
  "ar",    // Arabic - العربية
  "hi",    // Hindi - हिन्दी
  "bn",    // Bengali - বাংলা
  "th",    // Thai - ไทย
  "vi",    // Vietnamese - Tiếng Việt
  "id",    // Indonesian - Bahasa Indonesia
  "sv",    // Swedish - Svenska
  "no",    // Norwegian - Norsk
  "da",    // Danish - Dansk
  "fi",    // Finnish - Suomi
  "af",    // Afrikaans
  "sw",    // Swahili - Kiswahili
]

// Get current locale
console.log(getLocale()) // "ja"`
  },
  {
    id: 'file-upload',
    title: 'File Uploads',
    description: 'File validation',
    icon: Binary,
    code: `import { v } from "@oxog/vld"

// Basic file validation
const imageSchema = v.file()
  .max(5 * 1024 * 1024) // 5MB
  .mime(["image/jpeg", "image/png", "image/gif", "image/webp"])

// Document upload
const documentSchema = v.file()
  .max(10 * 1024 * 1024) // 10MB
  .mime([
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
  ])

// Avatar upload with size constraints
const avatarSchema = v.file()
  .max(2 * 1024 * 1024) // 2MB
  .mime(["image/jpeg", "image/png"])

// Multiple file upload
const gallerySchema = v.array(
  v.file()
    .max(10 * 1024 * 1024)
    .mime(["image/jpeg", "image/png", "image/webp"])
).min(1).max(10)

// Form with file and text fields
const profileUpdateSchema = v.object({
  name: v.string().min(1),
  bio: v.string().max(500).optional(),
  avatar: avatarSchema.optional(),
  documents: v.array(documentSchema).max(5).optional(),
})

// Usage with FormData
async function handleUpload(formData: FormData) {
  const file = formData.get("avatar") as File | null

  if (file) {
    const result = avatarSchema.safeParse(file)
    if (!result.success) {
      return { error: result.error.issues[0].message }
    }
    // Upload validated file
  }
}`
  },
  {
    id: 'xor-validation',
    title: 'XOR Validation',
    description: 'Exactly one match required',
    icon: Shield,
    code: `import { v } from "@oxog/vld"

// Contact form: require either email OR phone, not both
const contactSchema = v.object({
  name: v.string().min(1),
  message: v.string().min(10),
}).and(
  v.xor([
    v.object({ email: v.string().email() }),
    v.object({ phone: v.string() }),
  ])
)

const message = "Hello there!"
contactSchema.safeParse({ name: "Ada", message, email: "ada@example.com" }).success // true
contactSchema.safeParse({ name: "Ada", message, phone: "+1234567890" }).success     // true
contactSchema.safeParse({ name: "Ada", message, email: "ada@example.com", phone: "+1234567890" }).success // false - both match
contactSchema.safeParse({ name: "Ada", message }).success // false - neither matches

// Payment: exactly one payment method
const paymentSchema = v.xor([
  v.object({
    method: v.literal("card"),
    cardNumber: v.string().length(16),
    cvv: v.string().length(3),
    expiry: v.string(),
  }),
  v.object({
    method: v.literal("bank"),
    iban: v.iban(),
    bankCode: v.string(),
  }),
  v.object({
    method: v.literal("crypto"),
    walletAddress: v.string(),
    currency: v.enum(["BTC", "ETH", "USDT"]),
  }),
])`
  },
  {
    id: 'v3-features',
    title: 'V2 classes + ZodError',
    description: 'vV2 factory, ZodError-shaped errors',
    icon: Sparkles,
    code: `import { v, vV2, toZodError, ZodLikeError, setLocale } from "@oxog/vld"

// 1. vV2 - factory that returns the V2 classes (used by the drop-in benchmark)
const email = vV2.string().min(1).email()
email.parse("user@example.com")

// 2. Single V2 factories on v
const age = v.numberV2().int().min(18)

// 3. ZodError-shaped errors
const result = v.object({
  email: v.string().email(),
  age: v.number().int().min(18),
}).safeParse({ email: "bad", age: 12 })

if (!result.success) {
  result.error.flatten()
  // { formErrors: [], fieldErrors: { email: [...], age: [...] } }

  const zodErr = toZodError(result.error)
  zodErr instanceof ZodLikeError  // true
  zodErr.name === "ZodError"      // true
}

// 4. V2 + i18n
setLocale("tr")
const short = vV2.string().min(5).email().safeParse("xx")
if (!short.success) {
  console.log(short.error.issues[0].message) // "Metin en az 5 karakter olmalı"
}`
  },
]

export function ExamplesPage() {
  const [activeExample, setActiveExample] = useState(examples[0].id)
  const example = examples.find(e => e.id === activeExample)!

  return (
    <div className="min-h-screen">
      <div className="container-wide py-12">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="font-display text-4xl font-bold mb-4">Examples</h1>
            <p className="text-lg text-muted-foreground">
              Real-world examples showcasing VLD's powerful validation capabilities.
              Click on any example to see the full code.
            </p>
          </div>

          <div className="grid lg:grid-cols-4 gap-8">
            {/* Sidebar */}
            <div className="lg:col-span-1">
              <div className="sticky top-24 space-y-2">
                {examples.map((ex) => (
                  <button
                    key={ex.id}
                    onClick={() => setActiveExample(ex.id)}
                    className={cn(
                      'w-full text-left p-3 rounded-lg transition-all flex items-center gap-3',
                      activeExample === ex.id
                        ? 'bg-vld-primary/10 border border-vld-primary/30 shadow-sm'
                        : 'hover:bg-muted border border-transparent'
                    )}
                  >
                    <div className={cn(
                      'w-10 h-10 rounded-lg flex items-center justify-center',
                      activeExample === ex.id ? 'bg-vld-primary/20' : 'bg-muted'
                    )}>
                      <ex.icon className={cn(
                        'w-5 h-5',
                        activeExample === ex.id ? 'text-vld-primary' : 'text-muted-foreground'
                      )} />
                    </div>
                    <div>
                      <div className={cn(
                        'font-medium',
                        activeExample === ex.id && 'text-vld-primary'
                      )}>
                        {ex.title}
                      </div>
                      <div className="text-xs text-muted-foreground">{ex.description}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Code Panel */}
            <div className="lg:col-span-3">
              <div className="rounded-xl overflow-hidden border border-border shadow-lg">
                <div className="bg-muted/50 px-4 py-3 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-red-500/80" />
                      <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
                      <div className="w-3 h-3 rounded-full bg-green-500/80" />
                    </div>
                    <span className="font-medium ml-2">{example.title}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{example.description}</span>
                </div>
                <CodeBlock code={example.code} language="typescript" showLineNumbers />
              </div>

              {/* Example description */}
              <div className="mt-6 p-4 rounded-lg bg-muted/50 border border-border">
                <h3 className="font-medium mb-2 flex items-center gap-2">
                  <example.icon className="w-4 h-4 text-vld-primary" />
                  About this example
                </h3>
                <p className="text-sm text-muted-foreground">
                  {example.id === 'user-registration' && 'Complete user registration form with password confirmation, custom refinements, and error flattening for form display.'}
                  {example.id === 'api-validation' && 'REST API validation patterns including request body, query parameters with coercion, and response schemas.'}
                  {example.id === 'ecommerce' && 'E-commerce schemas for products, shopping carts, and orders with discriminated union payment methods.'}
                  {example.id === 'auth-jwt' && 'Decoding and validating a JWT payload with the jwtPayload codec (signature verification is left to your JWT library), plus session and OAuth schemas.'}
                  {example.id === 'discriminated-union' && 'Type-safe event handling with discriminated unions: the discriminator picks the option and narrows the type.'}
                  {example.id === 'codecs' && 'Bidirectional data transformation with the built-in codecs for strings, dates, URLs, binary data, and JWT payloads.'}
                  {example.id === 'recursive' && 'Self-referencing schemas using v.lazy() for tree structures, file systems, and comment threads.'}
                  {example.id === 'i18n' && 'Multi-language error messages from 68 locale modules - every Zod locale code, including Turkish, Japanese, Arabic, Ukrainian, Georgian, Tamil, and more.'}
                  {example.id === 'file-upload' && 'File upload validation with size limits, MIME type checking, and integration with FormData.'}
                  {example.id === 'xor-validation' && 'XOR validation ensuring exactly one option matches - useful for exclusive choices like payment methods.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
