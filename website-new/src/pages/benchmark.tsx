import { Zap, HardDrive, Cpu, TrendingUp, TrendingDown, Activity, CheckCircle2, Code2, Terminal, FileCode, FileText, Layers } from 'lucide-react'
import { cn } from '@/lib/utils'

// ============================================================================
// Where these numbers come from
// ============================================================================
// Every table on this page was produced by the scripts in the repository's
// /benchmarks directory against VLD 3.4.0 and Zod 4.6.7 on 2026-12-01:
// Node.js v24.15.0, Linux x64 (16-core desktop, other processes running).
// Absolute times depend on the machine; compare the ratios, and re-run the
// scripts on your own hardware before relying on them.

// ============================================================================
// Compiled validators - benchmarks/moltar-deep.cjs (ITER=200000 RUNS=21)
// ============================================================================
// ops/sec, median of 21 runs of 200,000 iterations each.
// "parse" = compile(schema).parse(input), "validate" = the compiled boolean
// check, for both libraries (Zod's compile() from the zod package).
const compileScenarios = [
  {
    name: 'moltarParseSafe',
    description: 'Moltar ParseSafe object (7 keys, nested 3-key object)',
    vldParse: 37_134_632,
    zodParse: 97_787_700,
    vldValidate: 77_867_490,
    zodValidate: 92_716_343,
  },
  {
    name: 'wideObject',
    description: '20-key flat object of numbers',
    vldParse: 5_883_935,
    zodParse: 7_965_651,
    vldValidate: 9_163_832,
    zodValidate: 8_766_323,
  },
  {
    name: 'arrayOfObjects',
    description: 'Array of 100 x 3-key objects',
    vldParse: 783_326,
    zodParse: 1_551_915,
    vldValidate: 3_155_495,
    zodValidate: 3_038_710,
  },
  {
    name: 'tuple',
    description: '5-item tuple of mixed types',
    vldParse: 67_155_942,
    zodParse: 36_899_743,
    vldValidate: 61_632_864,
    zodValidate: 32_347_751,
  },
  {
    name: 'union',
    description: 'Union of string, number, boolean',
    vldParse: 44_650_811,
    zodParse: 73_339_511,
    vldValidate: 58_990_890,
    zodValidate: 53_866_859,
  },
  {
    name: 'nested',
    description: '3 nested wrapper objects around a 3-key object',
    vldParse: 18_772_722,
    zodParse: 46_116_899,
    vldValidate: 48_491_808,
    zodValidate: 43_886_424,
  },
]

// Geometric means across all 6 scenarios.
function geoMean(arr: number[]): number {
  const logSum = arr.reduce((acc, v) => acc + Math.log(v), 0)
  return Math.exp(logSum / arr.length)
}

const parseGeoRatio = geoMean(compileScenarios.map((s) => s.vldParse / s.zodParse))
const validateGeoRatio = geoMean(compileScenarios.map((s) => s.vldValidate / s.zodValidate))

// ============================================================================
// Drop-in head-to-head - benchmarks/dropin-median.cjs
// ============================================================================
// Measured 2026-12-01: VLD 3.4.0 vs Zod 4.6.7, Node v24.15.0 / linux x64.
// The numbers below are the PER-SCENARIO MEDIAN of five full suite runs of
// benchmarks/dropin-vs-zod.cjs; the five geomeans spanned 3.06x-3.35x.
// Methodology: the SAME logical schema built in BOTH libraries using the public
// API, 1M safeParse ops, 21 runs median, 10k warmup. Every input is checked to
// produce the same accept/reject in both libraries before timing.
// The rows are rewritten by benchmarks/sync-dropin-figures.cjs - do not hand-edit.
const dropinScenarios = [
  { name: '1. string().min(1).email()',            vV2Ms: 63.91, v1Ms: 63.78, zodMs: 92.20 },
  { name: '2. number().int().positive().min(1)',   vV2Ms:  13.19, v1Ms: 22.50, zodMs: 81.88 },
  { name: '3. object({ a: string, b: number })',   vV2Ms: 17.62, v1Ms:  14.99, zodMs: 45.77 },
  { name: '4. tuple([string, number, boolean])',   vV2Ms: 47.39, v1Ms: 26.04, zodMs: 104.92 },
  { name: '5. array(string()).min(1).max(100)',    vV2Ms: 32.99, v1Ms: 28.14, zodMs: 177.06 },
  { name: '6. union([string, number])',            vV2Ms: 17.83, v1Ms: 17.31, zodMs: 46.21 },
  { name: '7. discriminatedUnion (cat | dog)',     vV2Ms: 23.75, v1Ms: 29.32, zodMs: 68.10 },
  { name: '8. nested object (3 levels)',           vV2Ms: 63.47, v1Ms: 61.70, zodMs: 280.04 },
  { name: '9. record(string())',                   vV2Ms: 86.23, v1Ms: 88.22, zodMs: 469.80 },
  { name: '10. literal("active")',                 vV2Ms: 14.53, v1Ms: 16.33, zodMs: 46.49 },
]

// Compute the geometric mean speedup over Zod
const dropinGeoV2 = Math.exp(
  Math.log(dropinScenarios.reduce((a, s) => a * (s.zodMs / s.vV2Ms), 1)) / dropinScenarios.length
)
const dropinGeoV1 = Math.exp(
  Math.log(dropinScenarios.reduce((a, s) => a * (s.zodMs / s.v1Ms), 1)) / dropinScenarios.length
)
const dropinV2Wins = dropinScenarios.filter((s) => s.vV2Ms < s.zodMs).length
const dropinV1Wins = dropinScenarios.filter((s) => s.v1Ms < s.zodMs).length

// ============================================================================
// Zod 4.6 `.validate()` head-to-head - benchmarks/validate-vs-zod.cjs
// ============================================================================
// Same call on both libraries: schema.validate(input). Each script run takes
// the median of 15 runs of 500k ops after a 10k warmup; the values below are
// the per-scenario median of five script runs on 2026-12-01 (Node v24.15.0,
// linux x64). Both libraries must agree on accept/reject before timing.
const validateScenarios = [
  { name: 'string().min(3).max(64).regex()',      zodMs: 47.27,   vldMs: 17.66 },
  { name: 'wide object (12 string fields)',       zodMs: 310.72,  vldMs: 13.12 },
  { name: 'nested object (3 levels)',             zodMs: 233.86,  vldMs: 31.78 },
  { name: 'array of 50 objects',                  zodMs: 2201.22, vldMs: 77.87 },
  { name: 'config object (defaults/optionals)',   zodMs: 107.28,  vldMs: 3.45 },
  { name: 'z.iban() checksum (Zod 4.6 format)',   zodMs: 91.98,   vldMs: 63.32 },
]

const validateGeoRatio2 = geoMean(validateScenarios.map((s) => s.zodMs / s.vldMs))
const validateWins = validateScenarios.filter((s) => s.vldMs < s.zodMs).length

// ============================================================================
// Bundle size - esbuild 0.28.2, bundle + minify, ESM, platform browser
// ============================================================================
// Measured 2026-12-01 on VLD 3.4.0 and Zod 4.6.7. The named-import probe is
//   import { object, string, number } from "<pkg>"
//   export const s = object({ a: string().email(), b: number().int() })
// and the namespace probe is the same schema through `import { z } from "<pkg>"`.
const bundleComparison = [
  { library: 'VLD - named imports', size: '140.7 KiB', raw: '33.6 KiB gzip', percentage: 19 },
  { library: 'Zod 4.6.7 - named imports', size: '87.8 KiB', raw: '25.6 KiB gzip', percentage: 12 },
  { library: 'VLD - import { z }', size: '747.4 KiB', raw: '133.6 KiB gzip', percentage: 100 },
  { library: 'Zod 4.6.7 - import { z }', size: '443.3 KiB', raw: '91.2 KiB gzip', percentage: 59 },
]

const features = [
  { icon: Cpu, title: 'Drop-in safeParse', description: 'The same 10 schemas built with vV2 and with Zod 4.6.7, 1M safeParse calls each, accept/reject checked before timing. VLD won all 10 scenarios in each of the five runs.', color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
  { icon: Zap, title: '.validate()', description: 'The Zod 4.6 boolean API on both libraries. VLD compiles the schema on the first call; it was faster in all 6 scenarios, from 1.5x (IBAN checksum) to 31x (config object).', color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
  { icon: Layers, title: 'Compiled validators', description: 'compile() on both libraries. Zod 4.6.7\'s compiled parse is faster than VLD\'s on 5 of 6 shapes; the compiled boolean checks are close, with VLD ahead on 5 of 6.', color: 'text-amber-500', bg: 'bg-amber-500/10' },
  { icon: HardDrive, title: 'Bundle size', description: 'VLD bundles larger than Zod 4.6.7 with esbuild: 140.7 KiB vs 87.8 KiB minified for a small named-import schema, and 747.4 KiB vs 443.3 KiB through import { z }.', color: 'text-blue-500', bg: 'bg-blue-500/10' },
]

// ============================================================================
// Reproducible benchmark scripts (root /benchmarks directory)
// ============================================================================
const benchmarkScripts = [
  {
    name: 'dropin-median.cjs (five-run median)',
    path: 'benchmarks/dropin-median.cjs',
    description: 'Runs the drop-in suite five times, prints the per-scenario median plus the geometric mean over those medians and writes benchmarks/dropin-median.json; npm run benchmark:dropin-median then applies the figures to README, docs and this page.',
    command: 'npm run benchmark:dropin-median',
  },
  {
    name: 'dropin-vs-zod.cjs (one run)',
    path: 'benchmarks/dropin-vs-zod.cjs',
    description: '10 scenarios where the same logical schema is built with VLD (V1 and vV2) and Zod. 1M safeParse ops x 21 runs median; every input is checked for identical accept/reject before timing.',
    command: 'node benchmarks/dropin-vs-zod.cjs',
  },
  {
    name: 'validate-vs-zod.cjs',
    path: 'benchmarks/validate-vs-zod.cjs',
    description: '.validate() and safeParse() on 6 schema shapes, 500k ops x 15 runs median. Exits non-zero if VLD .validate() is slower than Zod on any scenario.',
    command: 'node benchmarks/validate-vs-zod.cjs',
  },
  {
    name: 'moltar-deep.cjs',
    path: 'benchmarks/moltar-deep.cjs',
    description: 'Uncompiled parse, compiled parse and compiled validate for VLD and Zod on 6 schema shapes. Defaults to 100k iters x 11 runs; ITER/RUNS override.',
    command: 'ITER=200000 RUNS=21 node benchmarks/moltar-deep.cjs',
  },
  {
    name: 'compile-smoke.cjs',
    path: 'benchmarks/compile-smoke.cjs',
    description: 'Semantic equivalence checks for compiled schemas (parse/safeParse/validate, error paths, properties).',
    command: 'node benchmarks/compile-smoke.cjs',
  },
]

function formatOps(ops: number): string {
  if (ops >= 1_000_000_000) {
    return `${(ops / 1_000_000_000).toFixed(1)}B`
  } else if (ops >= 1_000_000) {
    return `${(ops / 1_000_000).toFixed(1)}M`
  } else if (ops >= 1_000) {
    return `${(ops / 1_000).toFixed(1)}K`
  }
  return ops.toString()
}

function OpsBar({ vld, zod }: { vld: number; zod: number }) {
  const max = Math.max(vld, zod)
  return (
    <div className="flex items-end gap-1 h-10">
      <div
        className="w-3 bg-vld-primary rounded-t transition-all"
        style={{ height: `${(vld / max) * 100}%` }}
        title={`VLD: ${formatOps(vld)} ops/sec`}
      />
      <div
        className="w-3 bg-zinc-400 dark:bg-zinc-500 rounded-t transition-all"
        style={{ height: `${(zod / max) * 100}%` }}
        title={`Zod: ${formatOps(zod)} ops/sec`}
      />
    </div>
  )
}

function RatioBadge({ ratio }: { ratio: number }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium',
        ratio >= 1
          ? 'bg-vld-success/10 text-vld-success'
          : 'bg-zinc-500/10 text-zinc-500'
      )}
    >
      {ratio >= 1 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {ratio.toFixed(2)}x
    </span>
  )
}

export function BenchmarkPage() {
  return (
    <div className="min-h-screen">
      <div className="container-wide py-12">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-vld-primary/10 border border-vld-primary/20 text-sm font-medium text-vld-primary mb-4">
              <Activity className="w-4 h-4" />
              <span>Measured with the repository&apos;s scripts</span>
            </div>
            <h1 className="font-display text-4xl lg:text-5xl font-bold mb-4">Performance Benchmarks</h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              VLD 3.4.0 against Zod 4.6.7, measured on 2026-12-01 with Node.js v24.15.0 on Linux x64. In the drop-in safeParse benchmark VLD has a <strong>3.31x geometric mean</strong> speedup with <strong>10/10 wins</strong>; the Zod 4.6 <strong>.validate()</strong> API is faster in all 6 scenarios. Zod is faster for <strong>compiled parse</strong> and produces <strong>smaller bundles</strong> - both are shown below.
            </p>
          </div>

          {/* Headline stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
            <div className="p-6 rounded-xl bg-gradient-to-br from-vld-primary/20 to-vld-secondary/20 border border-vld-primary/20">
              <div className="text-4xl font-bold gradient-text mb-1">{dropinGeoV2.toFixed(2)}x</div>
              <div className="text-sm text-muted-foreground">Drop-in safeParse geomean</div>
              <div className="text-xs text-vld-success mt-1">{dropinV2Wins}/{dropinScenarios.length} scenarios won</div>
            </div>
            <div className="p-6 rounded-xl bg-card border border-border">
              <div className="text-4xl font-bold text-vld-success mb-1">{validateGeoRatio2.toFixed(1)}x</div>
              <div className="text-sm text-muted-foreground">.validate() geomean</div>
              <div className="text-xs text-vld-success mt-1">{validateWins}/{validateScenarios.length} scenarios won</div>
            </div>
            <div className="p-6 rounded-xl bg-card border border-border">
              <div className="text-4xl font-bold text-vld-accent mb-1">{parseGeoRatio.toFixed(2)}x</div>
              <div className="text-sm text-muted-foreground">Compiled parse geomean</div>
              <div className="text-xs text-muted-foreground mt-1">below 1 = Zod is faster</div>
            </div>
            <div className="p-6 rounded-xl bg-card border border-border">
              <div className="text-4xl font-bold text-vld-warning mb-1">Node 24</div>
              <div className="text-sm text-muted-foreground">v24.15.0, Linux x64</div>
              <div className="text-xs text-muted-foreground mt-1">VLD 3.4.0 vs Zod 4.6.7</div>
            </div>
          </div>

          {/* Feature Cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {features.map((feature) => (
              <div key={feature.title} className="p-6 rounded-xl bg-card border border-border hover:border-vld-primary/30 transition-colors group">
                <div className={cn('w-12 h-12 rounded-lg flex items-center justify-center mb-4', feature.bg)}>
                  <feature.icon className={cn('w-6 h-6', feature.color)} />
                </div>
                <h3 className="font-semibold mb-2 group-hover:text-vld-primary transition-colors">{feature.title}</h3>
                <p className="text-sm text-muted-foreground">{feature.description}</p>
              </div>
            ))}
          </div>

          {/* Drop-in Head-to-Head */}
          <div className="rounded-xl border-2 border-vld-primary/40 mb-12 relative shadow-lg">
            <div className="absolute -top-3 left-6 px-3 py-0.5 bg-vld-primary text-primary-foreground text-xs font-bold rounded-full z-10">
              HEAD-TO-HEAD
            </div>
            <div className="bg-gradient-to-r from-vld-primary/15 to-emerald-500/10 px-6 py-5 border-b border-vld-primary/20 rounded-t-xl">
              <h2 className="font-display text-2xl font-semibold flex items-center gap-2 mb-2">
                <CheckCircle2 className="w-6 h-6 text-vld-primary" />
                Same schema, same input - VLD vs Zod 4.6.7 (safeParse)
              </h2>
              <p className="text-sm text-muted-foreground">
                10 scenarios where the same logical schema is built in both libraries using their public API.
                Every input is checked to produce the same accept/reject in both libraries before timing.
                Times are for 1M <code className="font-mono">safeParse</code> calls (median of 21 runs), and each row is the median of five full suite runs; the five run geomeans spanned 3.06x-3.35x.
              </p>
            </div>

            {/* Headline stat */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 p-6 bg-vld-primary/5 border-b border-vld-primary/20">
              <div className="text-center">
                <div className="text-5xl font-bold gradient-text mb-1">{dropinGeoV2.toFixed(2)}x</div>
                <div className="text-sm text-muted-foreground">vV2 vs Zod (geomean)</div>
                <div className="text-xs text-vld-success mt-1">{dropinV2Wins}/{dropinScenarios.length} wins</div>
              </div>
              <div className="text-center">
                <div className="text-5xl font-bold text-vld-primary mb-1">{dropinGeoV1.toFixed(2)}x</div>
                <div className="text-sm text-muted-foreground">v.* V1 vs Zod (geomean)</div>
                <div className="text-xs text-vld-success mt-1">{dropinV1Wins}/{dropinScenarios.length} wins</div>
              </div>
              <div className="text-center">
                <div className="text-5xl font-bold text-vld-accent mb-1">1M</div>
                <div className="text-sm text-muted-foreground">safeParse ops / scenario</div>
                <div className="text-xs text-muted-foreground mt-1">median of 21 runs</div>
              </div>
              <div className="text-center">
                <div className="text-5xl font-bold text-vld-success mb-1">5</div>
                <div className="text-sm text-muted-foreground">full suite runs</div>
                <div className="text-xs text-muted-foreground mt-1">per-scenario median</div>
              </div>
            </div>

            {/* Per-scenario table */}
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-6 py-3 font-medium">Scenario</th>
                    <th className="text-right px-4 py-3 font-medium text-vld-primary">vV2 (V2)</th>
                    <th className="text-right px-4 py-3 font-medium">v.* (V1)</th>
                    <th className="text-right px-4 py-3 font-medium">Zod 4.6.7</th>
                    <th className="text-right px-4 py-3 font-medium">V2 vs Zod</th>
                  </tr>
                </thead>
                <tbody>
                  {dropinScenarios.map((s, i) => {
                    const speedup = s.zodMs / s.vV2Ms
                    return (
                      <tr
                        key={s.name}
                        className={cn(
                          'border-b border-border last:border-0 hover:bg-muted/50 transition-colors',
                          i % 2 === 0 ? 'bg-transparent' : 'bg-muted/20'
                        )}
                      >
                        <td className="px-6 py-3 font-mono text-sm">{s.name}</td>
                        <td className="text-right px-4 py-3 font-mono text-vld-primary text-sm font-semibold">{s.vV2Ms.toFixed(2)}ms</td>
                        <td className="text-right px-4 py-3 font-mono text-muted-foreground text-sm">{s.v1Ms.toFixed(2)}ms</td>
                        <td className="text-right px-4 py-3 font-mono text-muted-foreground text-sm">{s.zodMs.toFixed(2)}ms</td>
                        <td className="text-right px-4 py-3">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-vld-primary/15 text-vld-primary text-sm font-bold">
                            <TrendingUp className="w-3.5 h-3.5" />
                            {speedup.toFixed(2)}x
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Code comparison side-by-side */}
            <div className="grid md:grid-cols-2 gap-0 border-t border-vld-primary/20">
              <div className="p-6 border-r border-vld-primary/20">
                <div className="text-xs font-mono text-zinc-500 mb-2 flex items-center gap-2">
                  <FileCode className="w-4 h-4" /> zod.ts
                </div>
                <pre className="text-xs font-mono bg-zinc-900 text-zinc-100 p-4 rounded-lg overflow-x-auto leading-relaxed">
{`import { z } from 'zod'

const UserSchema = z.object({
  name: z.string().min(1),
  age:  z.number().int().positive(),
  role: z.enum(['admin', 'user']),
  tags: z.array(z.string()).min(1).max(100)
})

const u = UserSchema.safeParse(input)
if (!u.success) console.log(u.error.format())`}
                </pre>
              </div>
              <div className="p-6">
                <div className="text-xs font-mono text-vld-primary mb-2 flex items-center gap-2">
                  <FileCode className="w-4 h-4" /> vld.ts - only the import changes
                </div>
                <pre className="text-xs font-mono bg-zinc-900 text-zinc-100 p-4 rounded-lg overflow-x-auto leading-relaxed">
{`import { z } from '@oxog/vld'  // or: import { vV2 as z } from '@oxog/vld'

const UserSchema = z.object({
  name: z.string().min(1),
  age:  z.number().int().positive(),
  role: z.enum(['admin', 'user']),
  tags: z.array(z.string()).min(1).max(100)
})

const u = UserSchema.safeParse(input)
if (!u.success) console.log(u.error.format())  // same shape, VLD message text`}
                </pre>
              </div>
            </div>

            <div className="bg-vld-primary/5 border-t border-vld-primary/20 px-6 py-3 text-sm text-muted-foreground rounded-b-xl">
              <CheckCircle2 className="w-4 h-4 inline mr-1.5 text-vld-success" />
              <strong>Run it yourself:</strong> <code className="font-mono text-vld-primary">npm run benchmark:dropin-median</code> - builds, runs the suite five times and prints the per-scenario medians.
            </div>
          </div>

          {/* Zod 4.6 `.validate()` head-to-head */}
          <div className="rounded-xl border border-border overflow-hidden mb-12">
            <div className="bg-muted/50 px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold flex items-center gap-2">
                  <Zap className="w-5 h-5 text-vld-primary" />
                  `.validate()` - VLD vs Zod 4.6.7 (boolean, no result objects)
                </h2>
                <p className="text-sm text-muted-foreground">
                  The same <code className="font-mono">schema.validate(input)</code> call on both libraries. 500k ops x 15 runs median per script run; each row is the median of five script runs on 2026-12-01. <code className="font-mono">benchmarks/validate-vs-zod.cjs</code> fails if VLD is slower on any scenario.
                </p>
              </div>
              <div className="hidden sm:flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-vld-primary" />
                  <span>VLD</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-zinc-400 dark:bg-zinc-500" />
                  <span>Zod 4.6.7</span>
                </div>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-6 py-4 font-medium">Scenario</th>
                    <th className="text-right px-4 py-4 font-medium">Zod validate</th>
                    <th className="text-right px-4 py-4 font-medium text-vld-primary">VLD validate</th>
                    <th className="text-right px-4 py-4 font-medium">Speedup</th>
                  </tr>
                </thead>
                <tbody>
                  {validateScenarios.map((s2, i) => (
                    <tr
                      key={s2.name}
                      className={cn(
                        'border-b border-border last:border-0 hover:bg-muted/50 transition-colors',
                        i % 2 === 0 ? 'bg-transparent' : 'bg-muted/20'
                      )}
                    >
                      <td className="px-6 py-4 font-medium font-mono text-sm">{s2.name}</td>
                      <td className="text-right px-4 py-4 font-mono text-muted-foreground text-sm">{s2.zodMs.toFixed(2)} ms</td>
                      <td className="text-right px-4 py-4 font-mono text-vld-primary text-sm font-semibold">{s2.vldMs.toFixed(2)} ms</td>
                      <td className="text-right px-4 py-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-vld-success/10 text-vld-success">
                          {(s2.zodMs / s2.vldMs).toFixed(1)}x faster
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-6 py-4 border-t border-border bg-muted/20">
              <p className="text-sm text-muted-foreground">
                VLD compiles each schema on its first <code className="font-mono">.validate()</code> call and reuses the
                compiled check. The large ratios on object-heavy shapes come from that compiled path; the IBAN scenario is
                dominated by the checksum and is close.
              </p>
            </div>
          </div>

          {/* Compiled validators */}
          <div className="rounded-xl border border-border overflow-hidden mb-12">
            <div className="bg-muted/50 px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold flex items-center gap-2">
                  <Zap className="w-5 h-5 text-vld-primary" />
                  Compiled validators - VLD vs Zod 4.6.7 (ops/sec)
                </h2>
                <p className="text-sm text-muted-foreground">
                  compile(schema).parse() and the compiled boolean check on both libraries, 6 schema shapes, 200,000 iterations x 21 runs median.
                  Without compile(), VLD&apos;s plain parse was faster than Zod&apos;s plain parse on all 6 shapes in the same run.
                </p>
              </div>
              <div className="hidden sm:flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-vld-primary" />
                  <span>VLD</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-zinc-400 dark:bg-zinc-500" />
                  <span>Zod 4.6.7</span>
                </div>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-6 py-4 font-medium">Scenario</th>
                    <th className="text-center px-2 py-4 font-medium w-16">Bars</th>
                    <th className="text-right px-4 py-4 font-medium text-vld-primary">VLD parse</th>
                    <th className="text-right px-4 py-4 font-medium">Zod parse</th>
                    <th className="text-right px-4 py-4 font-medium">Ratio</th>
                    <th className="text-right px-4 py-4 font-medium text-vld-primary">VLD validate</th>
                    <th className="text-right px-4 py-4 font-medium">Zod validate</th>
                    <th className="text-right px-4 py-4 font-medium">Ratio</th>
                  </tr>
                </thead>
                <tbody>
                  {compileScenarios.map((s, i) => (
                    <tr
                      key={s.name}
                      className={cn(
                        'border-b border-border last:border-0 hover:bg-muted/50 transition-colors',
                        i % 2 === 0 ? 'bg-transparent' : 'bg-muted/20'
                      )}
                    >
                      <td className="px-6 py-4">
                        <div className="font-medium font-mono text-sm">{s.name}</div>
                        <div className="text-xs text-muted-foreground">{s.description}</div>
                      </td>
                      <td className="px-2 py-4">
                        <div className="flex justify-center gap-3">
                          <OpsBar vld={s.vldParse} zod={s.zodParse} />
                          <OpsBar vld={s.vldValidate} zod={s.zodValidate} />
                        </div>
                      </td>
                      <td className="text-right px-4 py-4 font-mono text-vld-primary text-sm font-semibold">{formatOps(s.vldParse)}</td>
                      <td className="text-right px-4 py-4 font-mono text-muted-foreground text-sm">{formatOps(s.zodParse)}</td>
                      <td className="text-right px-4 py-4">
                        <RatioBadge ratio={s.vldParse / s.zodParse} />
                      </td>
                      <td className="text-right px-4 py-4 font-mono text-vld-primary text-sm font-semibold">{formatOps(s.vldValidate)}</td>
                      <td className="text-right px-4 py-4 font-mono text-muted-foreground text-sm">{formatOps(s.zodValidate)}</td>
                      <td className="text-right px-4 py-4">
                        <RatioBadge ratio={s.vldValidate / s.zodValidate} />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-vld-primary/30 bg-vld-primary/5">
                    <td colSpan={4} className="px-6 py-4 font-semibold text-sm">Geometric mean (VLD / Zod)</td>
                    <td className="text-right px-4 py-4">
                      <RatioBadge ratio={parseGeoRatio} />
                    </td>
                    <td colSpan={2} className="px-4 py-4"></td>
                    <td className="text-right px-4 py-4">
                      <RatioBadge ratio={validateGeoRatio} />
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Bundle Size */}
          <div className="rounded-xl border border-border overflow-hidden mb-12">
            <div className="bg-muted/50 px-6 py-4 border-b border-border">
              <h3 className="font-semibold flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-vld-primary" />
                Bundle Size (esbuild, bundled + minified)
              </h3>
            </div>
            <div className="p-6 space-y-4">
              {bundleComparison.map((lib) => (
                <div key={lib.library}>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="font-medium">{lib.library}</span>
                    <span className="text-muted-foreground">{lib.size} <span className="text-xs">({lib.raw})</span></span>
                  </div>
                  <div className="h-3 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${lib.percentage}%`,
                        backgroundColor: lib.library.startsWith('VLD') ? 'var(--color-vld-primary)' : '#a1a1aa'
                      }}
                    />
                  </div>
                </div>
              ))}
              <p className="text-xs text-muted-foreground mt-4">
                Measured 2026-12-01 with esbuild 0.28.2 (ESM, platform browser) on a schema of <code className="font-mono">object({'{'} a: string().email(), b: number().int() {'}'})</code>.
                Named imports tree-shake; <code className="font-mono">import {'{ z }'}</code> pulls in most of either library.
                The repository guards its own sizes with <code className="font-mono">npm run verify:treeshake</code>.
              </p>
            </div>
          </div>

          {/* Benchmark scripts */}
          <div className="rounded-xl border border-border overflow-hidden mb-12">
            <div className="bg-muted/50 px-6 py-4 border-b border-border">
              <h2 className="font-display text-xl font-semibold flex items-center gap-2">
                <Code2 className="w-5 h-5 text-vld-primary" />
                Reproducible Benchmark Scripts
              </h2>
              <p className="text-sm text-muted-foreground">All scripts live under <code className="font-mono">/benchmarks</code> and need a fresh <code className="font-mono">npm run build</code></p>
            </div>
            <div className="divide-y divide-border">
              {benchmarkScripts.map((s) => (
                <div key={s.name} className="p-6">
                  <div className="flex items-start gap-4">
                    <FileCode className="w-5 h-5 text-vld-primary mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-baseline gap-3 mb-1">
                        <span className="font-mono text-sm font-semibold">{s.name}</span>
                        <span className="text-xs text-muted-foreground font-mono">{s.path}</span>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">{s.description}</p>
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-background/60 border border-border/50 font-mono text-xs">
                        <Terminal className="w-3.5 h-3.5 text-vld-primary shrink-0" />
                        <code className="text-foreground">{s.command}</code>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* AOT compile methodology */}
          <div className="rounded-xl border border-border overflow-hidden mb-12">
            <div className="bg-muted/50 px-6 py-4 border-b border-border">
              <h2 className="font-display text-xl font-semibold flex items-center gap-2">
                <FileText className="w-5 h-5 text-vld-primary" />
                How v.compile() works
              </h2>
              <p className="text-sm text-muted-foreground">Walk the schema, emit flat guards, return true / COMPILE_INVALID</p>
            </div>
            <div className="p-6 space-y-4 text-sm text-muted-foreground">
              <p>
                <code className="text-vld-primary font-mono">v.compile(schema)</code> walks the schema and emits a single JavaScript
                function via <code className="font-mono">new Function(...)</code>. The body is a flat <code className="font-mono">if (typeof x !== "...") return INVALID</code> chain.
              </p>
              <p>
                The compiled validator returns <code className="font-mono">true</code> on success or a <code className="font-mono">COMPILE_INVALID</code> sentinel on failure. <code className="text-vld-primary font-mono">v.validate()</code> returns
                the boolean directly; <code className="text-vld-primary font-mono">v.compile(s).parse(input)</code> builds the output and delegates to <code className="font-mono">safeParse</code> on failure,
                so errors are the same as the uncompiled schema&apos;s. <code className="font-mono">compile()</code> returns a compiled copy and leaves the original schema unchanged.
              </p>
              <p>
                Schemas that cannot be lowered (transforms, strict/passthrough/catchall objects, ...) are refused rather than mis-compiled, and
                where <code className="font-mono">new Function</code> is blocked the boolean check falls back to an interpreter.
              </p>
            </div>
          </div>

          {/* Methodology */}
          <div className="p-6 rounded-xl bg-muted/50 border border-border">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-vld-primary" />
              Methodology & Reproducibility
            </h3>
            <div className="grid sm:grid-cols-2 gap-4 text-sm text-muted-foreground">
              <div>
                <p className="font-medium text-foreground mb-1">Environment</p>
                <ul className="space-y-1">
                  <li>• Node.js v24.15.0, Linux x64, 16 cores (shared desktop, other processes running)</li>
                  <li>• VLD 3.4.0 (built from the release commit), Zod 4.6.7</li>
                  <li>• Measured 2026-12-01, one benchmark process at a time</li>
                </ul>
              </div>
              <div>
                <p className="font-medium text-foreground mb-1">Configuration</p>
                <ul className="space-y-1">
                  <li>• Drop-in: 1M ops x 21 runs median, 10k warmup, median of 5 suite runs</li>
                  <li>• .validate(): 500k ops x 15 runs median, 10k warmup, median of 5 script runs</li>
                  <li>• Compiled: 200k iterations x 21 runs median, 40k warmup, one run</li>
                  <li>• <code className="font-mono">process.hrtime.bigint()</code> timing</li>
                </ul>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <p className="text-sm text-muted-foreground">Run these benchmarks yourself:</p>
              <div className="p-3 rounded-lg bg-background/50 font-mono text-sm space-y-1">
                <div><span className="text-muted-foreground">$</span> npm run build</div>
                <div><span className="text-muted-foreground">$</span> node benchmarks/dropin-median.cjs</div>
                <div><span className="text-muted-foreground">$</span> node benchmarks/validate-vs-zod.cjs</div>
                <div><span className="text-muted-foreground">$</span> ITER=200000 RUNS=21 node benchmarks/moltar-deep.cjs</div>
              </div>
            </div>
          </div>

          {/* Disclaimer */}
          <div className="mt-8 p-4 rounded-lg border border-border bg-muted/30">
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">Note:</strong> Results vary with hardware, Node.js version and system load; the ratios between
              libraries are more stable than the absolute times. The drop-in figures (3.31x geomean vs Zod 4.6.7, 10/10 wins) come from
              <code className="font-mono"> benchmarks/dropin-median.cjs</code> and are written to README, docs and this page by
              <code className="font-mono"> benchmarks/sync-dropin-figures.cjs</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
