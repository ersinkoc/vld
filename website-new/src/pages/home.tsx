import { Link } from 'react-router-dom'
import { ArrowRight, Zap, Shield, Package, Code, CheckCircle2, Sparkles, GitCompare, Terminal, Cpu, Languages, Layers, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CodeBlock, CommandLine } from '@/components/ui/code-block'

const features = [
  {
    icon: Zap,
    title: '3.31x Faster safeParse',
    description: 'In the repository\'s drop-in benchmark (the same 10 schemas built with VLD and Zod 4.6.7, accept/reject checked first) VLD wins 10/10 scenarios with a 3.31x geomean - median of 5 runs, Node 24, Linux. Conditions and raw numbers are on the Benchmarks page.',
    color: 'from-amber-500 to-orange-500',
  },
  {
    icon: Layers,
    title: 'Zod-compatible API',
    description: '`import { z } from "@oxog/vld"` gives the Zod 4 factory names, chain methods, issue structure and subpaths (v4, v4-mini, v4/core, v4/locales). Default English message text differs from Zod - see the Introduction.',
    color: 'from-cyan-500 to-blue-500',
  },
  {
    icon: Sparkles,
    title: 'Zod 4.6 APIs Built In',
    description: '`.validate()` boolean checks (compiled on first call), `z.iban()`, `z.currencyCode()`, `z.instanceof().properties()`, and `z.withParser()`.',
    color: 'from-violet-500 to-purple-500',
  },
  {
    icon: AlertCircle,
    title: 'ZodError-shaped Errors',
    description: 'Errors are named ZodError and carry .issues, .format() and .flatten(); `toZodError()` wraps them for code that wants a separate object.',
    color: 'from-rose-500 to-pink-500',
  },
  {
    icon: Shield,
    title: 'CSP-Safe Validation',
    description: 'Where new Function is blocked (strict CSP, MV3 extensions, some edge runtimes) .validate() falls back to an interpreter that calls the runtime parser\'s own checks, then to the runtime parser - same verdicts.',
    color: 'from-emerald-500 to-teal-500',
  },
  {
    icon: Sparkles,
    title: 'LLM Retry Tooling',
    description: 'toRetryMessage() turns a failed parse into a compact retry string that names enum values verbatim; describeSchema() derives prompt constraints from the schema.',
    color: 'from-fuchsia-500 to-purple-500',
  },
  {
    icon: Shield,
    title: 'Type-Safe',
    description: 'Full TypeScript inference. Your types are always in sync with your schemas.',
    color: 'from-emerald-500 to-teal-500',
  },
  {
    icon: Package,
    title: 'Zero Dependencies',
    description: 'No runtime dependencies; ESM and CommonJS builds with type declarations for both.',
    color: 'from-blue-500 to-cyan-500',
  },
  {
    icon: Languages,
    title: '68 Locale Modules',
    description: 'Every Zod locale code plus extras such as af, es-MX and sw - Ukrainian to Yoruba, loadable lazily.',
    color: 'from-purple-500 to-pink-500',
  },
  {
    icon: Cpu,
    title: 'Tree-Shakable',
    description: '`sideEffects: false` and per-feature subpath exports; the release check bundles probe apps with esbuild and rollup to keep the root import small.',
    color: 'from-rose-500 to-red-500',
  },
  {
    icon: Code,
    title: 'Ecosystem Checked',
    description: 'The release check runs a TypeScript fixture app against both libraries and @hookform/resolvers\' zodResolver against VLD schemas.',
    color: 'from-indigo-500 to-violet-500',
  },
]

const quickExample = `import { z, toZodError } from "@oxog/vld"

const userSchema = z.object({
  name:  z.string().min(2).max(100),
  email: z.string().email(),
  age:   z.number().int().positive().optional(),
  role:  z.enum(["admin", "user", "guest"]),
  tags:  z.array(z.string()).min(1),
})

// Infer the TypeScript type from the schema
type User = z.infer<typeof userSchema>

const data: unknown = { name: "Ada", email: "ada@example.com", role: "admin", tags: [] }

const result = userSchema.safeParse(data)
if (!result.success) {
  console.log(result.error.flatten().fieldErrors)
  // { tags: ['Invalid field "tags": Array must have at least 1 items'] }
  const zodErr = toZodError(result.error) // ZodError-shaped copy
} else {
  const user: User = result.data // fully typed
}`

const zodComparison = `// Zod 4.6:
//   import { z } from "zod"

// VLD: only the import line changes
import { z } from "@oxog/vld"

const schema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
})

schema.safeParse({ name: "Ada", email: "ada@example.com" }).success // true

// Optionally use the V2 classes measured in the drop-in benchmark:
//   import { vV2 as z } from "@oxog/vld"`

const resultPatternExample = `import { v, match, tryCatch, definePlugin, createVldKernel } from "@oxog/vld"

// Result Pattern - functional error handling
const result = tryCatch(() => JSON.parse('{"name":"Ada"}'))
const name = match(result, {
  ok: (data) => data.name,
  err: () => "default",
}) // "Ada"

// Plugin registry - named validator factories
const myPlugin = definePlugin({
  name: "my-plugin",
  version: "1.0.0",
  validators: {
    phone: () => v.string().regex(/^\\+?[1-9]\\d{1,14}$/),
  },
})
const kernel = createVldKernel({ plugins: [myPlugin] })
kernel.getValidator("phone")?.isValid("+1234567890") // true`

const stats = [
  { value: '3.31x', label: 'Drop-in safeParse', sublabel: 'geomean vs Zod 4.6.7' },
  { value: '10/10', label: 'Scenarios Won', sublabel: 'same schema, same input' },
  { value: '0', label: 'Dependencies', sublabel: 'runtime' },
  { value: '68', label: 'Locale Modules', sublabel: 'every Zod locale code' },
]

const comparisons = [
  { feature: 'safeParse speed (drop-in benchmark)', vld: '3.31x geomean, 10/10', zod: 'baseline', winner: 'vld' },
  { feature: 'z Alias', vld: 'import { z } from "@oxog/vld"', zod: 'native', winner: 'tie' },
  { feature: '.validate() (Zod 4.6 API)', vld: 'faster in 6/6 scenarios', zod: 'baseline', winner: 'vld' },
  { feature: 'Zod 4.6 API surface', vld: 'validate / iban / properties / withParser', zod: 'native', winner: 'tie' },
  { feature: 'Default error message text', vld: 'own English wording', zod: 'native', winner: 'zod' },
  { feature: 'ZodError shape', vld: '.issues / .format() / .flatten()', zod: 'native', winner: 'tie' },
  { feature: 'Built-in i18n', vld: '68 locale modules', zod: '63 locales', winner: 'tie' },
  { feature: 'Ready-made codecs', vld: 'stringToNumber, jsonCodec, ...', zod: 'z.codec() only', winner: 'vld' },
]

export function HomePage() {
  return (
    <div className="relative">
      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex items-center overflow-hidden">
        {/* Background effects */}
        <div className="absolute inset-0 bg-grid opacity-50" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-gradient-radial opacity-30" />
        <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-vld-accent/10 rounded-full blur-3xl" />

        <div className="container-wide relative py-20 lg:py-32">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
            {/* Left: Content */}
            <div className="max-w-xl">
              <div className="animate-fade-in">
                <div className="tag mb-6">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>v3.6.0 - Zod 4-compatible API, 3.31x faster safeParse in the drop-in benchmark (10/10 scenarios vs Zod 4.6.7, measured on 3.4.0), 68 locale modules, CSP-safe validation, LLM retry tooling</span>
                </div>
              </div>

              <h1 className="animate-fade-in stagger-1 font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6 text-balance">
                Fast, Zod-compatible Validation for{' '}
                <span className="gradient-text">TypeScript</span>
              </h1>

              <p className="animate-fade-in stagger-2 text-lg text-muted-foreground mb-8 leading-relaxed">
                A type-safe validation library with zero dependencies and a <strong>Zod 4-compatible API</strong>: change <code className="font-mono text-vld-primary">import {'{ z }'}</code> from <code className="font-mono">"zod"</code> to <code className="font-mono text-vld-primary">"@oxog/vld"</code> and most code runs unchanged (default error message text differs). In the repository&apos;s drop-in benchmark VLD is <strong>3.31x faster</strong> geometric mean vs Zod 4.6.7 on safeParse (10/10 scenarios, median of 5 runs, Node 24 on Linux), and the Zod 4.6 <strong>.validate()</strong> boolean API is faster in every measured scenario.
              </p>

              <div className="animate-fade-in stagger-3 flex flex-wrap items-center gap-4 mb-10">
                <Button variant="gradient" size="xl" asChild>
                  <Link to="/docs">
                    Get Started
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                </Button>
                <Button variant="outline" size="xl" asChild>
                  <Link to="/playground">Try Playground</Link>
                </Button>
              </div>

              <div className="animate-fade-in stagger-4">
                <CommandLine command="npm install @oxog/vld" />
              </div>
            </div>

            {/* Right: Code Preview */}
            <div className="animate-fade-in stagger-5 lg:pl-8">
              <div className="relative">
                <div className="absolute -inset-4 bg-gradient-to-r from-vld-primary/20 to-cyan-500/20 rounded-2xl blur-2xl opacity-50" />
                <CodeBlock
                  code={quickExample}
                  language="typescript"
                  filename="schema.ts"
                  showLineNumbers
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="relative py-16 border-y border-border bg-muted/30">
        <div className="container-wide">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat, i) => (
              <div
                key={stat.label}
                className="text-center animate-fade-in"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <div className="font-display text-4xl lg:text-5xl font-bold gradient-text mb-1">
                  {stat.value}
                </div>
                <div className="font-medium text-foreground">{stat.label}</div>
                <div className="text-sm text-muted-foreground">{stat.sublabel}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Simple API Section */}
      <section className="py-24 lg:py-32">
        <div className="container-wide">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <div className="tag mb-4">
                <Terminal className="w-3.5 h-3.5" />
                <span>Simple API</span>
              </div>
              <h2 className="font-display text-3xl lg:text-4xl font-bold mb-6">
                Intuitive, Chainable API
              </h2>
              <p className="text-lg text-muted-foreground mb-8 leading-relaxed">
                Define schemas with a clean, chainable API that feels natural.
                Get full TypeScript inference without any configuration.
              </p>

              <ul className="space-y-4 mb-8">
                {[
                  'Full type inference from schemas',
                  'Chainable validation methods',
                  'Detailed, localized error messages',
                  'safeParse for error handling',
                  'Custom refinements and transforms',
                  'Async validation support',
                ].map((item, i) => (
                  <li
                    key={item}
                    className="flex items-center gap-3 animate-fade-in"
                    style={{ animationDelay: `${i * 0.05}s` }}
                  >
                    <div className="w-5 h-5 rounded-full bg-vld-success/20 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-vld-success" />
                    </div>
                    <span className="text-foreground">{item}</span>
                  </li>
                ))}
              </ul>

              <div className="flex gap-4">
                <Button variant="primary" asChild>
                  <Link to="/docs">
                    Documentation
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
                <Button variant="ghost" asChild>
                  <Link to="/api">API Reference</Link>
                </Button>
              </div>
            </div>

            <div className="relative">
              <div className="absolute -inset-4 bg-gradient-to-br from-emerald-500/10 to-cyan-500/10 rounded-2xl blur-2xl" />
              <CodeBlock
                code={resultPatternExample}
                language="typescript"
                filename="features.ts"
                showLineNumbers
              />
            </div>
          </div>
        </div>
      </section>

      {/* Comparison Section */}
      <section className="py-24 lg:py-32 bg-muted/30">
        <div className="container-wide">
          <div className="text-center mb-16">
            <div className="tag mx-auto mb-4">
              <GitCompare className="w-3.5 h-3.5" />
              <span>Zod Comparison</span>
            </div>
            <h2 className="font-display text-3xl lg:text-4xl font-bold mb-4">
              Why Switch to VLD?
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Drop-in replacement for Zod with release-gated performance and package compatibility.
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-8 items-start">
            <CodeBlock
              code={zodComparison}
              language="typescript"
              filename="comparison.ts"
              showLineNumbers
            />

            <div className="bg-card rounded-xl border border-border overflow-hidden">
              <div className="p-4 border-b border-border bg-muted/50">
                <h3 className="font-display font-semibold">Feature Comparison</h3>
              </div>
              <div className="divide-y divide-border">
                {comparisons.map((row) => (
                  <div
                    key={row.feature}
                    className="flex items-center p-4 hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex-1 text-sm font-medium">{row.feature}</div>
                    <div className={`w-28 text-center text-sm ${row.winner === 'vld' ? 'text-vld-success font-semibold' : ''}`}>
                      {row.vld}
                    </div>
                    <div className={`w-28 text-center text-sm ${row.winner === 'zod' ? 'text-vld-success font-semibold' : 'text-muted-foreground'}`}>
                      {row.zod}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="text-center mt-10">
            <Button variant="outline" asChild>
              <Link to="/benchmark">
                View Full Benchmarks
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-24 lg:py-32">
        <div className="container-wide">
          <div className="text-center mb-16">
            <h2 className="font-display text-3xl lg:text-4xl font-bold mb-4">
              Why Choose VLD?
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Built for performance without sacrificing developer experience.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, i) => (
              <div
                key={f.title}
                className="group p-6 rounded-xl bg-card border border-border hover:border-transparent transition-all duration-300 animate-fade-in relative overflow-hidden"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                {/* Hover gradient */}
                <div className={`absolute inset-0 bg-gradient-to-br ${f.color} opacity-0 group-hover:opacity-5 transition-opacity`} />

                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <f.icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="font-display text-lg font-semibold mb-2">{f.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 lg:py-32 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid opacity-30" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-radial opacity-40" />

        <div className="container-wide relative text-center">
          <h2 className="font-display text-3xl lg:text-5xl font-bold mb-6">
            Ready to Validate Faster?
          </h2>
          <p className="text-lg text-muted-foreground mb-10 max-w-xl mx-auto">
            Swap the package name, keep the Zod-shaped imports, and verify with the same release checks used by VLD.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-10">
            <Button variant="gradient" size="xl" asChild>
              <Link to="/docs">
                Get Started
                <ArrowRight className="w-5 h-5" />
              </Link>
            </Button>
            <Button variant="outline" size="xl" asChild>
              <a href="https://github.com/ersinkoc/vld" target="_blank" rel="noopener noreferrer">
                Star on GitHub
              </a>
            </Button>
          </div>

          <CommandLine command="npm install @oxog/vld" className="max-w-md mx-auto" />
        </div>
      </section>
    </div>
  )
}
