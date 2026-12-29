import {
  VldBase,
  type ParseResult,
  VLD_VALIDATOR_TYPES,
  type ValidatorType,
  type ErrorParam,
  type IssueMessageFn,
  type TypeErrorParam,
  resolveErrorMessage,
  messageFnOf,
  applyIssueMessage,
  createTypeIssue,
  abortOf,
  markAborted,
} from './base';
import { localized, messageText, type Message } from '../locales/runtime';
import { VldError, type VldIssue } from '../errors-core';

/**
 * Type for number validation check functions
 */
type NumberCheck = (value: number) => boolean;

/** Largest finite IEEE 754 single-precision value. */
export const FLOAT32_MAX = 3.4028234663852886e38;

function decimalPlaces(n: number): number {
  const match = /(?:\.(\d+))?(?:e([+-]\d+))?$/i.exec(String(n));
  const fraction = match?.[1]?.length ?? 0;
  const exponent = match?.[2] ? Number(match[2]) : 0;
  return Math.max(0, fraction - exponent);
}

/**
 * `value` is a multiple of `step`. Decimal steps such as 0.1 are not exactly
 * representable in binary, so `2.3 % 0.1` is not ~0; those are compared in
 * scaled integer space (like Zod's floatSafeRemainder).
 * @internal
 */
export function isMultipleOf(value: number, step: number): boolean {
  const remainder = Math.abs(value % step);
  if (remainder < Number.EPSILON || Math.abs(remainder - Math.abs(step)) < Number.EPSILON) {
    return true;
  }
  if (Number.isInteger(step)) {
    return false;
  }
  const places = Math.max(decimalPlaces(value), decimalPlaces(step));
  const scale = 10 ** places;
  const scaledValue = Math.round(value * scale);
  const scaledStep = Math.round(step * scale);
  // The scaled doubles are exact integers only while |scaled| * 2^-52 stays well below 0.5 (2^50 leaves a wide margin).
  if (Math.abs(scaledValue) <= 2 ** 50 && Math.abs(scaledStep) <= 2 ** 50) {
    return scaledStep !== 0 && scaledValue % scaledStep === 0;
  }
  // Larger scaled values are no longer exact doubles: compare the shortest decimal forms exactly.
  const bigValue = scaleDecimal(value, places);
  const bigStep = scaleDecimal(step, places);
  return (
    bigValue !== undefined && bigStep !== undefined && bigStep !== 0n && bigValue % bigStep === 0n
  );
}

/** `n` (its shortest decimal form) times 10^places as an exact BigInt; undefined for non-finite numbers. */
function scaleDecimal(n: number, places: number): bigint | undefined {
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(n));
  if (!match) return undefined;
  const fraction = match[3] ?? '';
  const shift = places - fraction.length + (match[4] ? Number(match[4]) : 0);
  const digits = BigInt(match[2]! + fraction) * 10n ** BigInt(Math.max(shift, 0));
  return match[1] ? -digits : digits;
}
type NumberFastCheckMode = 'none' | 'positive' | 'positive-int' | undefined;

/**
 * Metadata for a single number constraint, enabling Zod 4-compatible issues.
 */
interface NumberCheckMeta {
  readonly kind:
    | 'min'
    | 'max'
    | 'int'
    | 'gt'
    | 'lt'
    | 'multiple_of'
    | 'finite'
    | 'safe'
    | 'bounded'
    | 'other';
  readonly value?: number;
  readonly inclusive?: boolean;
  readonly message: Message | undefined;
  /** Message function of the check's error param, called per issue with the input. */
  readonly messageFn?: IssueMessageFn | undefined;
  /** Zod `abort: true`: a failure stops the checks after this one. */
  readonly abort?: boolean;
  /** `bounded` (uint32, int64, float32, ...): the range and integer flag of the format. */
  readonly minimum?: number;
  readonly maximum?: number;
  readonly integer?: boolean;
}

interface NumberJSONSchemaHints {
  type?: 'number' | 'integer';
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  multipleOf?: number;
}

/**
 * Configuration for number validator
 */
interface NumberValidatorConfig {
  readonly checks: ReadonlyArray<NumberCheck>;
  readonly errorMessage: Message | undefined;
  readonly validatorType?: ValidatorType;
  readonly jsonSchema: NumberJSONSchemaHints | undefined;
  readonly checkMetas: ReadonlyArray<NumberCheckMeta> | undefined;
  /** Factory-level error param (`v.number({ error })`): the invalid_type message. */
  readonly typeError?: TypeErrorParam | undefined;
}

/**
 * Immutable number validator with chainable methods
 */
export class VldNumber extends VldBase<number, number> {
  protected readonly config: NumberValidatorConfig;
  private readonly _checks: ReadonlyArray<NumberCheck>;
  private readonly _isSimple: boolean;
  private readonly _fastCheckMode: NumberFastCheckMode;
  private readonly _checkMetas: ReadonlyArray<NumberCheckMeta> | undefined;

  /**
   * Protected constructor to allow extension while maintaining immutability
   */
  protected constructor(config?: Partial<NumberValidatorConfig>) {
    super(config?.validatorType || VLD_VALIDATOR_TYPES.NUMBER);
    this.config = {
      checks: config?.checks || [],
      errorMessage: config?.errorMessage,
      jsonSchema: config?.jsonSchema,
      checkMetas: config?.checkMetas,
      typeError: config?.typeError,
    };
    this._checks = this.config.checks;
    this._isSimple = this._checks.length === 0;
    this._fastCheckMode = this.detectFastCheckMode();
    this._checkMetas = this.config.checkMetas;
  }

  /**
   * Build a sibling validator with `config`, keeping the concrete subclass
   * (e.g. v.coerce.*) so every chain method preserves coercion.
   */
  protected derive(config: Partial<NumberValidatorConfig>): this {
    return new (this.constructor as new (config: Partial<NumberValidatorConfig>) => this)({
      typeError: this.config.typeError,
      ...config,
    });
  }

  private detectFastCheckMode(): NumberFastCheckMode {
    if (this._checks.length === 0) {
      return 'none';
    }
    // Decide from the per-check metadata, not the JSON Schema hints: hints
    // such as type 'integer' are also set by safe()/int32()/..., which would
    // otherwise let positive() skip those checks entirely.
    const metas = this.config.checkMetas;
    if (metas === undefined) {
      // Internal construction without metadata: fall back to the hints.
      const schema = this.config.jsonSchema;
      if (schema?.exclusiveMinimum !== 0) return undefined;
      if (this._checks.length === 1 && schema.type !== 'integer') return 'positive';
      if (this._checks.length === 2 && schema.type === 'integer') return 'positive-int';
      return undefined;
    }
    if (metas.length !== this._checks.length) {
      return undefined;
    }
    const isPositive = (m: NumberCheckMeta) => m.kind === 'gt' && m.value === 0;
    if (metas.length === 1 && isPositive(metas[0]!)) {
      return 'positive';
    }
    if (metas.length === 2 && metas.some(isPositive) && metas.some((m) => m.kind === 'int')) {
      return 'positive-int';
    }
    return undefined;
  }

  /**
   * Returns true if this validator has custom checks (min, max, positive, etc.)
   * Used by VldObject for optimized fast-path dispatch
   */
  get hasCustomChecks(): boolean {
    return !this._isSimple;
  }

  /**
   * Returns true if this is a simple number validator with no custom checks
   * Used by VldObject for optimized fast-path dispatch
   */
  get isSimple(): boolean {
    // A factory-level message keeps containers off their own type-check fast path.
    return this._isSimple && this.config.typeError === undefined;
  }

  get minValue(): number | null {
    return this.config.jsonSchema?.minimum ?? this.config.jsonSchema?.exclusiveMinimum ?? null;
  }

  get maxValue(): number | null {
    return this.config.jsonSchema?.maximum ?? this.config.jsonSchema?.exclusiveMaximum ?? null;
  }

  get isInt(): boolean {
    return this.config.jsonSchema?.type === 'integer';
  }

  get isFinite(): boolean {
    return true;
  }

  get format(): string | null {
    return (this.config.jsonSchema as any)?.format ?? null;
  }

  /**
   * Create a new number validator
   */
  static create(params?: TypeErrorParam): VldNumber {
    return new VldNumber(params === undefined ? undefined : { typeError: params });
  }

  /**
   * Parse and validate a number value
   * Zod 4 behavior: Infinity and NaN are rejected by default (they are not valid numbers).
   */
  parse(value: unknown): number {
    // Zod 4 rejects Infinity, -Infinity, and NaN for z.number()
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new VldError([
        createTypeIssue('number', value, this.config.typeError, this._typeMessage(value)),
      ]);
    }

    switch (this._fastCheckMode) {
      case 'none':
        return value;
      case 'positive':
        if (value > 0) return value;
        throw new VldError([this._positiveIssue(value)]);
      case 'positive-int':
        if (value > 0 && Number.isSafeInteger(value)) return value;
        throw new VldError(this._positiveIntIssues(value));
    }

    return this.parseKnownNumber(value);
  }

  /**
   * Message for an invalid_type issue. A non-number gets the type message, not
   * the last check's message (min/max/...); NaN / Infinity keep the configured
   * message, which is what finite() reports.
   */
  private _typeMessage(value: unknown): string | undefined {
    return typeof value === 'number' && this.config.errorMessage !== undefined
      ? messageText(this.config.errorMessage)
      : undefined;
  }

  /**
   * Build the Zod 4-compatible VldIssue for a failed number check.
   */
  private _createCheckIssue(
    kind: string,
    value: number | undefined,
    message: Message | undefined
  ): VldIssue {
    switch (kind) {
      case 'min':
        return {
          code: 'too_small',
          path: [],
          origin: 'number',
          minimum: value!,
          inclusive: true,
          message: messageText(message || `Too small: expected number to be >=${value}`),
        };
      case 'max':
        return {
          code: 'too_big',
          path: [],
          origin: 'number',
          maximum: value!,
          inclusive: true,
          message: messageText(message || `Too big: expected number to be <=${value}`),
        };
      case 'gt':
        return {
          code: 'too_small',
          path: [],
          origin: 'number',
          minimum: value!,
          inclusive: false,
          message: messageText(message || `Too small: expected number to be >${value}`),
        };
      case 'lt':
        return {
          code: 'too_big',
          path: [],
          origin: 'number',
          maximum: value!,
          inclusive: false,
          message: messageText(message || `Too big: expected number to be <${value}`),
        };
      case 'int':
        return {
          code: 'invalid_type',
          path: [],
          expected: 'int',
          format: 'safeint',
          received: 'number',
          message: messageText(message || 'Invalid input: expected int, received number'),
        };
      case 'multiple_of':
        return {
          code: 'not_multiple_of',
          path: [],
          origin: 'number',
          divisor: value!,
          message: messageText(message || `Invalid number: must be a multiple of ${value}`),
        };
      default:
        return { code: 'custom', path: [], message: messageText(message || 'Invalid number') };
    }
  }

  /**
   * Issue for a failed positive()+int() fast path: a non-positive value is
   * too_small (not an int error), each with its own check's message.
   */
  private _positiveIntIssues(value: number): VldIssue[] {
    // With metadata, every failing check reports in order (Zod): -1.5 is too_small and not an int.
    if (this._checkMetas !== undefined) return this._collectIssues(value)!;
    const kind = value > 0 ? 'int' : 'gt';
    return [this._issueForFailedMeta({ kind, value: 0, message: this.config.errorMessage }, value)];
  }

  /** Failed positive() fast path: the check's own meta when there is one. */
  private _positiveIssue(value: number): VldIssue {
    const meta = this._checkMetas?.[0] ?? {
      kind: 'gt' as const,
      value: 0,
      message: this.config.errorMessage,
    };
    return this._issueForFailedMeta(meta, value);
  }

  private _issueForFailedMeta(meta: NumberCheckMeta, value: number): VldIssue {
    const issue =
      meta.kind === 'bounded'
        ? this._boundedIssue(meta, value)
        : meta.kind === 'int'
          ? this._intIssue(value, meta.message)
          : this._createCheckIssue(meta.kind, meta.value, meta.message);
    return applyIssueMessage(issue, meta.messageFn, value, meta);
  }

  /** Numeric formats fail as Zod's do: not an int, below the range, or above it. */
  private _boundedIssue(meta: NumberCheckMeta, value: number): VldIssue {
    if (meta.integer && !Number.isInteger(value))
      return this._createCheckIssue('int', undefined, meta.message);
    if (meta.minimum !== undefined && value < meta.minimum)
      return this._createCheckIssue('min', meta.minimum, meta.message);
    return this._createCheckIssue('max', meta.maximum, meta.message);
  }

  /** int() failure: an integer outside the safe range is too_big / too_small (Zod). */
  private _intIssue(value: number, message: Message | undefined): VldIssue {
    if (Number.isInteger(value)) {
      const tooBig = value > 0;
      const bound = tooBig ? Number.MAX_SAFE_INTEGER : Number.MIN_SAFE_INTEGER;
      return {
        code: tooBig ? 'too_big' : 'too_small',
        path: [],
        origin: 'int',
        ...(tooBig ? { maximum: bound } : { minimum: bound }),
        inclusive: true,
        note: 'Integers must be within the safe integer range.',
        message: messageText(
          message ||
            `${tooBig ? 'Too big' : 'Too small'}: expected int to be ${tooBig ? '<=' : '>='}${bound}`
        ),
      };
    }
    return this._createCheckIssue('int', undefined, message);
  }

  /**
   * Run all checks against a known number and return the index of the first failing check, or -1.
   */
  /**
   * JSON Schema hints for int() / safe(): an integer within the safe range
   * (as Zod emits), keeping any narrower bound set earlier in the chain.
   */
  private _safeIntegerHints(): NumberJSONSchemaHints {
    const hints = this.config.jsonSchema;
    return {
      ...hints,
      type: 'integer',
      minimum: Math.max(hints?.minimum ?? Number.MIN_SAFE_INTEGER, Number.MIN_SAFE_INTEGER),
      maximum: Math.min(hints?.maximum ?? Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER),
    };
  }

  /**
   * Metas for the checks already present. Checks added without a meta (e.g.
   * finite(), between()) leave the list missing; pad it with fallback metas so
   * a new meta lands at its own check's index instead of an earlier one.
   */
  private _metasForExistingChecks(): ReadonlyArray<NumberCheckMeta> {
    return (
      this.config.checkMetas ??
      this.config.checks.map(() => ({ kind: 'other' as const, message: this.config.errorMessage }))
    );
  }

  /**
   * Issues of every failing check, in order (Zod), or null. A failure stops the
   * remaining checks when its check asks to abort or it is a type failure (a
   * non-integer for int()), as Zod's fatal issues do.
   */
  private _collectIssues(value: number): VldIssue[] | null {
    const checks = this._checks;
    const metas = this._checkMetas;
    let issues: VldIssue[] | null = null;
    for (let i = 0; i < checks.length; i++) {
      if (!checks[i]!(value)) {
        const meta = metas?.[i] ?? { kind: 'other' as const, message: this.config.errorMessage };
        const issue = this._issueForFailedMeta(meta, value);
        (issues ??= []).push(issue);
        if (meta.abort === true) {
          markAborted(issue);
          break;
        }
        if (issue.code === 'invalid_type') break;
      }
    }
    return issues;
  }

  /**
   * Parse a value that has already passed the number type guard.
   * @internal Used by object validators to avoid duplicate hot-path checks.
   */
  parseKnownNumber(value: number): number {
    switch (this._fastCheckMode) {
      case 'none':
        return value;
      case 'positive':
        if (value > 0) return value;
        throw new VldError([this._positiveIssue(value)]);
      case 'positive-int':
        if (value > 0 && Number.isSafeInteger(value)) return value;
        throw new VldError(this._positiveIntIssues(value));
    }

    const issues = this._collectIssues(value);
    if (issues !== null) {
      throw new VldError(issues);
    }
    return value;
  }

  /**
   * Safely parse and validate a number value
   */
  safeParse(value: unknown): ParseResult<number> {
    // Zod 4 rejects Infinity, -Infinity, and NaN for z.number()
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return {
        success: false,
        error: new VldError([
          createTypeIssue('number', value, this.config.typeError, this._typeMessage(value)),
        ]),
      };
    }

    try {
      const issues = this._collectIssues(value);
      if (issues !== null) {
        return { success: false, error: new VldError(issues) };
      }
    } catch (error) {
      if (error instanceof VldError) return { success: false, error };
      return {
        success: false,
        error: new VldError([{ code: 'custom', path: [], message: (error as Error).message }]),
      };
    }

    return { success: true, data: value };
  }

  /**
   * Create a new validator with minimum value constraint
   */
  min(value: number, message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => v >= value],
      errorMessage: resolveErrorMessage(message, localized.numberMin(value)),
      jsonSchema: { ...this.config.jsonSchema, minimum: value },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'min',
          value,
          inclusive: true,
          message: resolveErrorMessage(message, localized.numberMin(value)),
        },
      ],
    });
  }

  /**
   * Create a new validator with maximum value constraint
   */
  max(value: number, message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => v <= value],
      errorMessage: resolveErrorMessage(message, localized.numberMax(value)),
      jsonSchema: { ...this.config.jsonSchema, maximum: value },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'max',
          value,
          inclusive: true,
          message: resolveErrorMessage(message, localized.numberMax(value)),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for integer values
   */
  int(message?: ErrorParam): VldNumber {
    return this.derive({
      // Safe range, as Zod: 2 ** 60 is an integer but not one a number can represent exactly.
      checks: [...this.config.checks, (v: number) => Number.isSafeInteger(v)],
      errorMessage: resolveErrorMessage(message, localized.numberInt),
      jsonSchema: this._safeIntegerHints(),
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'int',
          message: resolveErrorMessage(message, localized.numberInt),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for positive values
   */
  positive(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => v > 0],
      errorMessage: resolveErrorMessage(message, localized.numberPositive),
      jsonSchema: { ...this.config.jsonSchema, exclusiveMinimum: 0 },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'gt',
          value: 0,
          inclusive: false,
          message: resolveErrorMessage(message, localized.numberPositive),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for negative values
   */
  negative(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => v < 0],
      errorMessage: resolveErrorMessage(message, localized.numberNegative),
      jsonSchema: { ...this.config.jsonSchema, exclusiveMaximum: 0 },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'lt',
          value: 0,
          inclusive: false,
          message: resolveErrorMessage(message, localized.numberNegative),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for non-negative values
   */
  nonnegative(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => v >= 0],
      errorMessage: resolveErrorMessage(message, localized.numberNonnegative),
      jsonSchema: { ...this.config.jsonSchema, minimum: 0 },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'min',
          value: 0,
          inclusive: true,
          message: resolveErrorMessage(message, localized.numberNonnegative),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for non-positive values
   */
  nonpositive(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => v <= 0],
      errorMessage: resolveErrorMessage(message, localized.numberNonpositive),
      jsonSchema: { ...this.config.jsonSchema, maximum: 0 },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'max',
          value: 0,
          inclusive: true,
          message: resolveErrorMessage(message, localized.numberNonpositive),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for finite values
   */
  finite(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => Number.isFinite(v)],
      errorMessage: resolveErrorMessage(message, localized.numberFinite),
      jsonSchema: this.config.jsonSchema,
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'other',
          message: resolveErrorMessage(message, localized.numberFinite),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for safe integer values
   */
  safe(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => Number.isSafeInteger(v)],
      errorMessage: resolveErrorMessage(message, localized.numberSafe),
      jsonSchema: this._safeIntegerHints(),
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'int',
          message: resolveErrorMessage(message, localized.numberSafe),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks if value is multiple of another
   */
  multipleOf(value: number, message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [
        ...this.config.checks,
        (v: number) => {
          return isMultipleOf(v, value);
        },
      ],
      errorMessage: resolveErrorMessage(message, localized.numberMultipleOf(value)),
      jsonSchema: { ...this.config.jsonSchema, multipleOf: value },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'multiple_of',
          value,
          message: resolveErrorMessage(message, localized.numberMultipleOf(value)),
        },
      ],
    });
  }

  /**
   * Alias for multipleOf
   */
  step(value: number, message?: ErrorParam): VldNumber {
    return this.multipleOf(value, message);
  }

  /**
   * Create a new validator with a range constraint
   */
  between(min: number, max: number, message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => v >= min && v <= max],
      errorMessage: resolveErrorMessage(message, `Number must be between ${min} and ${max}`),
      jsonSchema: { ...this.config.jsonSchema, minimum: min, maximum: max },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'other',
          message: resolveErrorMessage(message, `Number must be between ${min} and ${max}`),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for even numbers
   * BUG-011 FIX: Require integers for even/odd validation (more mathematically correct)
   */
  even(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [
        ...this.config.checks,
        (v: number) => {
          // Even/odd only makes sense for integers
          if (!Number.isInteger(v)) {
            return false;
          }
          return v % 2 === 0;
        },
      ],
      errorMessage: resolveErrorMessage(message, 'Number must be even'),
      jsonSchema: { ...this.config.jsonSchema, type: 'integer', multipleOf: 2 },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'other',
          message: resolveErrorMessage(message, 'Number must be even'),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for odd numbers
   * BUG-011 FIX: Require integers for even/odd validation (more mathematically correct)
   */
  odd(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [
        ...this.config.checks,
        (v: number) => {
          // Even/odd only makes sense for integers
          if (!Number.isInteger(v)) {
            return false;
          }
          return v % 2 !== 0;
        },
      ],
      errorMessage: resolveErrorMessage(message, 'Number must be odd'),
      jsonSchema: { ...this.config.jsonSchema, type: 'integer' },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'other',
          message: resolveErrorMessage(message, 'Number must be odd'),
        },
      ],
    });
  }

  /**
   * Create a new validator with strict greater than constraint
   * Zod 4 API parity - strictly greater than (not equal to)
   */
  gt(value: number, message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => v > value],
      errorMessage: resolveErrorMessage(message, `Too small: expected number to be >${value}`),
      jsonSchema: { ...this.config.jsonSchema, exclusiveMinimum: value },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'gt',
          value,
          inclusive: false,
          message: resolveErrorMessage(message, `Too small: expected number to be >${value}`),
        },
      ],
    });
  }

  /**
   * Create a new validator with strict less than constraint
   * Zod 4 API parity - strictly less than (not equal to)
   */
  lt(value: number, message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => v < value],
      errorMessage: resolveErrorMessage(message, `Too big: expected number to be <${value}`),
      jsonSchema: { ...this.config.jsonSchema, exclusiveMaximum: value },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'lt',
          value,
          inclusive: false,
          message: resolveErrorMessage(message, `Too big: expected number to be <${value}`),
        },
      ],
    });
  }

  /**
   * Create a new validator with greater than or equal constraint
   * Zod 4 API parity - alias for min()
   */
  gte(value: number, message?: ErrorParam): VldNumber {
    return this.min(value, message);
  }

  /**
   * Create a new validator with less than or equal constraint
   * Zod 4 API parity - alias for max()
   */
  lte(value: number, message?: ErrorParam): VldNumber {
    return this.max(value, message);
  }

  /**
   * Create a validator for unsigned 32-bit integers
   * Range: 0 to 4,294,967,295
   */
  uint32(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [
        ...this.config.checks,
        (v: number) => Number.isSafeInteger(v) && v >= 0 && v <= 4294967295,
      ],
      errorMessage: resolveErrorMessage(message, 'Expected an unsigned 32-bit integer'),
      jsonSchema: { ...this.config.jsonSchema, type: 'integer', minimum: 0, maximum: 4294967295 },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'bounded',
          minimum: 0,
          maximum: 4294967295,
          integer: true,
          message: resolveErrorMessage(message, 'Expected an unsigned 32-bit integer'),
        },
      ],
    });
  }

  /**
   * Create a validator for unsigned 64-bit integers
   * Range: 0 to 2^53-1 (safe integer limit)
   */
  uint64(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => Number.isSafeInteger(v) && v >= 0],
      errorMessage: resolveErrorMessage(message, 'Expected an unsigned 64-bit integer'),
      jsonSchema: { ...this.config.jsonSchema, type: 'integer', minimum: 0 },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'bounded',
          minimum: 0,
          maximum: Number.MAX_SAFE_INTEGER,
          integer: true,
          message: resolveErrorMessage(message, 'Expected an unsigned 64-bit integer'),
        },
      ],
    });
  }

  /**
   * Create a validator for signed 32-bit integers
   * Range: -2,147,483,648 to 2,147,483,647
   */
  int32(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [
        ...this.config.checks,
        (v: number) => Number.isSafeInteger(v) && v >= -2147483648 && v <= 2147483647,
      ],
      errorMessage: resolveErrorMessage(message, 'Expected a signed 32-bit integer'),
      jsonSchema: {
        ...this.config.jsonSchema,
        type: 'integer',
        minimum: -2147483648,
        maximum: 2147483647,
      },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'bounded',
          minimum: -2147483648,
          maximum: 2147483647,
          integer: true,
          message: resolveErrorMessage(message, 'Expected a signed 32-bit integer'),
        },
      ],
    });
  }

  /**
   * Create a validator for signed 64-bit integers
   * Range: -(2^53-1) to 2^53-1 (safe integer limit)
   */
  int64(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => Number.isSafeInteger(v)],
      errorMessage: resolveErrorMessage(message, 'Expected a signed 64-bit integer'),
      jsonSchema: { ...this.config.jsonSchema, type: 'integer' },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'bounded',
          minimum: Number.MIN_SAFE_INTEGER,
          maximum: Number.MAX_SAFE_INTEGER,
          integer: true,
          message: resolveErrorMessage(message, 'Expected a signed 64-bit integer'),
        },
      ],
    });
  }

  /**
   * Create a validator for 32-bit floats (IEEE 754 single precision)
   * Range: -3.4e38 to 3.4e38, precision ~7 decimal digits
   */
  float32(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [
        ...this.config.checks,
        (v: number) => Number.isFinite(v) && Math.abs(v) <= FLOAT32_MAX,
      ],
      errorMessage: resolveErrorMessage(message, 'Expected a 32-bit float'),
      jsonSchema: { ...this.config.jsonSchema, minimum: -FLOAT32_MAX, maximum: FLOAT32_MAX },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'bounded',
          minimum: -FLOAT32_MAX,
          maximum: FLOAT32_MAX,
          message: resolveErrorMessage(message, 'Expected a 32-bit float'),
        },
      ],
    });
  }

  /**
   * Create a validator for 64-bit floats (IEEE 754 double precision)
   * Alias for standard number validation
   */
  float64(message?: ErrorParam): VldNumber {
    return this.derive({
      checks: [...this.config.checks, (v: number) => Number.isFinite(v)],
      errorMessage: resolveErrorMessage(message, 'Expected a 64-bit float'),
      jsonSchema: this.config.jsonSchema,
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'other',
          message: resolveErrorMessage(message, 'Expected a 64-bit float'),
        },
      ],
    });
  }
}
