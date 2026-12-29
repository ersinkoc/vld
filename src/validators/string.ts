import {
  VldBase,
  type ParseResult,
  VLD_VALIDATOR_TYPES,
  type ValidatorType,
  type ErrorParam,
  type ErrorMap,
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
import {
  codePointLength,
  hasExactLength,
  hasMaxLength,
  hasMinLength,
} from '../utils/string-length';
import { isValidIPv6Address, isValidCidrV6 } from '../utils/ip-validation';
import {
  regexes as FORMAT_REGEXES,
  isoDateTimeRegex,
  isoFormatOptions,
  isValidJwtToken,
  type ISODateTimeOptions,
  type ISOTimeOptions,
} from './regexes';
import { VldError, type VldIssue } from '../errors-core';

/**
 * Email pattern shared with v.email() (Zod 4's default): rejects `mailto:`,
 * quoted locals, IP literals and labels starting with '-' that a loose
 * pattern let through. Domain labels end at their dot, so rejection stays
 * linear time on long dotted domains (no ReDoS).
 */
const FAST_EMAIL_REGEX = FORMAT_REGEXES.email;

/**
 * Pre-compiled regex patterns for common validations
 * Optimized to prevent ReDoS attacks
 */
const REGEX_PATTERNS = {
  email: FAST_EMAIL_REGEX, // Use simplified fast regex
  // Shared with the top-level format validators (Zod 4.6 sources): uuid
  // accepts v1-v8 plus the nil/max UUIDs.
  uuid: FORMAT_REGEXES.uuid(),
  url: /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&//=]*)$/, // Fixed unnecessary escapes
  ipv4: FORMAT_REGEXES.ipv4,
  // Simplified IPv6 regex to prevent ReDoS - splits into multiple checks for performance
  ipv6Basic: /^[0-9a-fA-F:]+$/,
  uuidv4: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  uuidv6: /^[0-9a-f]{8}-[0-9a-f]{4}-6[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  uuidv7: /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  // Zod 4.6 emoji source: requires at least one pictographic/indicator/keycap
  // character, so component-only strings are rejected.
  emoji:
    /^(?=[\s\S]*[\p{Extended_Pictographic}\p{Regional_Indicator}\u20E3])[\p{Extended_Pictographic}\p{Emoji_Component}]+$/u,
  base64: /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/,
  // Zod 4.6 base64url source: charset + mod-4 length (RFC 4648 unpadded).
  base64url: /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/,
  jwt: /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/,
  nanoid: /^[A-Za-z0-9_-]{21}$/,
  cuid: /^c[^\s-]{8,}$/i,
  cuid2: /^[0-9a-z]+$/,
  ulid: FORMAT_REGEXES.ulid,
  cidrv4: FORMAT_REGEXES.cidrv4,
  e164: FORMAT_REGEXES.e164,
  xid: FORMAT_REGEXES.xid,
  guid: /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/i,
  ksuid: /^[0-9A-Za-z]{27}$/,
  isoDate: FORMAT_REGEXES.date,
  isoTime: /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/,
  // Calendar-valid date, seconds required, UTC "Z" required.
  isoDateTime: new RegExp(
    `^${FORMAT_REGEXES.date.source.slice(1, -1)}T(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?Z$`
  ),
  isoDuration: FORMAT_REGEXES.duration,
};

// BUG-NEW-001 FIX: IPv6 validation moved to shared utility (src/utils/ip-validation.ts)

/**
 * String formats the AOT compiler (src/compile.ts) can inline as regex
 * checks, with their exact source and flags so compiled validators agree
 * with the runtime parser.
 */
export const COMPILABLE_FORMATS: Record<
  'email' | 'url' | 'uuid',
  { source: string; flags: string }
> = {
  email: { source: FAST_EMAIL_REGEX.source, flags: FAST_EMAIL_REGEX.flags },
  url: { source: REGEX_PATTERNS.url.source, flags: REGEX_PATTERNS.url.flags },
  uuid: { source: REGEX_PATTERNS.uuid.source, flags: REGEX_PATTERNS.uuid.flags },
};
// to eliminate code duplication between string.ts and coercion/string.ts

/**
 * Type for string validation check functions
 */
type StringCheck = (value: string) => boolean;

/**
 * Type for string transformation functions
 */
type StringTransform = (value: string) => string;

interface StringJSONSchemaHints {
  minLength?: number;
  maxLength?: number;
  exactLength?: number;
  format?: string;
  pattern?: string;
  /** startsWith/endsWith/includes constraints, for JSON Schema output. */
  affixes?: ReadonlyArray<{
    readonly kind: 'startsWith' | 'endsWith' | 'includes';
    readonly value: string;
  }>;
}

/**
 * Metadata for a single string constraint, enabling Zod 4-compatible issues.
 */
interface StringCheckMeta {
  readonly kind: 'min' | 'max' | 'length' | 'format' | 'regex' | 'other';
  readonly value?: number;
  readonly format?: string;
  readonly pattern?: string;
  readonly flags?: string;
  readonly message: Message | undefined;
  /** Message function of the check's error param, called per issue with the input. */
  readonly messageFn?: IssueMessageFn | undefined;
  /** Zod `abort: true`: a failure stops the checks after this one. */
  readonly abort?: boolean;
}

/**
 * Configuration for string validator
 */
interface StringValidatorConfig {
  readonly checks: ReadonlyArray<StringCheck>;
  readonly transforms: ReadonlyArray<StringTransform>;
  readonly errorMessage: Message | undefined;
  readonly validatorType?: ValidatorType;
  readonly jsonSchema: StringJSONSchemaHints | undefined;
  readonly checkMetas: ReadonlyArray<StringCheckMeta> | undefined;
  /** Factory-level error param (`v.string({ error })`): the invalid_type message. */
  readonly typeError?: TypeErrorParam | undefined;
}

function createStringError(message: string): VldError {
  return new VldError([{ code: 'invalid_string', path: [], message }]);
}

/**
 * Immutable string validator with chainable methods
 * Features pre-compiled validation functions for maximum performance
 */
export class VldString extends VldBase<string, string> {
  protected readonly config: StringValidatorConfig;
  private readonly _checks: ReadonlyArray<StringCheck>;
  private readonly _transforms: ReadonlyArray<StringTransform>;
  private readonly _isSimple: boolean;
  private readonly _checkMetas: ReadonlyArray<StringCheckMeta> | undefined;

  /**
   * Protected constructor to allow extension while maintaining immutability
   */
  protected constructor(config?: Partial<StringValidatorConfig>) {
    // Use config.validatorType if provided (for coercion validators), otherwise default to STRING
    super(config?.validatorType || VLD_VALIDATOR_TYPES.STRING);
    this.config = {
      checks: config?.checks || [],
      transforms: config?.transforms || [],
      errorMessage: config?.errorMessage,
      jsonSchema: config?.jsonSchema,
      checkMetas: config?.checkMetas,
      typeError: config?.typeError,
    };
    this._checks = this.config.checks;
    this._transforms = this.config.transforms;
    this._isSimple = this._checks.length === 0 && this._transforms.length === 0;
    this._checkMetas = this.config.checkMetas;
  }

  /**
   * Build a sibling validator with `config`, keeping the concrete subclass
   * (e.g. v.coerce.*) so every chain method preserves coercion.
   */
  protected derive(config: Partial<StringValidatorConfig>): this {
    return new (this.constructor as new (config: Partial<StringValidatorConfig>) => this)({
      typeError: this.config.typeError,
      ...config,
    });
  }

  /**
   * Create a new string validator
   */
  static create(params?: TypeErrorParam): VldString {
    return new VldString(params === undefined ? undefined : { typeError: params });
  }

  /**
   * Returns true if this is a simple string validator with no transforms or checks
   * Used by VldObject for optimized fast-path dispatch
   */
  get isSimple(): boolean {
    // A factory-level message keeps containers off their own type-check fast path.
    return this._isSimple && this.config.typeError === undefined;
  }

  /** Zod: largest lower bound across the min/length checks, in code points. */
  get minLength(): number | null {
    let minimum: number | null = null;
    for (const meta of this._checkMetas ?? []) {
      if (meta.kind === 'min' || meta.kind === 'length') {
        const value = meta.value as number;
        minimum = minimum === null ? value : Math.max(minimum, value);
      }
    }
    return minimum;
  }

  /** Zod: smallest upper bound across the max/length checks, in code points. */
  get maxLength(): number | null {
    let maximum: number | null = null;
    for (const meta of this._checkMetas ?? []) {
      if (meta.kind === 'max' || meta.kind === 'length') {
        const value = meta.value as number;
        maximum = maximum === null ? value : Math.min(maximum, value);
      }
    }
    return maximum;
  }

  /** Zod: format of the last format check, or null. */
  get format(): string | null {
    const metas = this._checkMetas;
    if (metas === undefined) return null;
    for (let i = metas.length - 1; i >= 0; i--) {
      const format = metas[i]!.format;
      if (format !== undefined) return format;
    }
    return null;
  }

  /**
   * Build the Zod 4-compatible VldIssue for a failed check at the given index.
   */
  private _createCheckIssue(meta: StringCheckMeta, value?: string): VldIssue {
    return applyIssueMessage(this._buildCheckIssue(meta, value), meta.messageFn, value, meta);
  }

  private _buildCheckIssue(meta: StringCheckMeta, value?: string): VldIssue {
    switch (meta.kind) {
      case 'min':
        return {
          code: 'too_small',
          path: [],
          origin: 'string',
          minimum: meta.value!,
          inclusive: true,
          message: messageText(
            meta.message || `Too small: expected string to have >=${meta.value} characters`
          ),
        };
      case 'max':
        return {
          code: 'too_big',
          path: [],
          origin: 'string',
          maximum: meta.value!,
          inclusive: true,
          message: messageText(
            meta.message || `Too big: expected string to have <=${meta.value} characters`
          ),
        };
      case 'length':
        if (value !== undefined && codePointLength(value) < meta.value!) {
          return {
            code: 'too_small',
            path: [],
            origin: 'string',
            minimum: meta.value!,
            inclusive: true,
            exact: meta.value!,
            message: messageText(
              meta.message || `Too small: expected string to have exactly ${meta.value} characters`
            ),
          };
        }
        return {
          code: 'too_big',
          path: [],
          origin: 'string',
          maximum: meta.value!,
          inclusive: true,
          exact: meta.value!,
          message: messageText(
            meta.message || `Too big: expected string to have exactly ${meta.value} characters`
          ),
        };
      case 'format': {
        const issue: VldIssue = {
          code: 'invalid_format',
          path: [],
          origin: 'string',
          format: meta.format!,
          message: messageText(meta.message || `Invalid ${meta.format}`),
        };
        if (meta.pattern !== undefined) issue.pattern = meta.pattern;
        return issue;
      }
      case 'regex': {
        const issue: VldIssue = {
          code: 'invalid_format',
          path: [],
          origin: 'string',
          format: 'regex',
          message: messageText(meta.message || 'Invalid string: does not match pattern'),
        };
        if (meta.pattern !== undefined) issue.pattern = meta.pattern;
        return issue;
      }
      default:
        return {
          code: 'custom',
          path: [],
          message: messageText(meta.message || 'Invalid string'),
        };
    }
  }

  /**
   * Run all checks against a known string: the issue of every failing check (Zod), or null.
   */
  private _runChecks(result: string): VldIssue[] | null {
    const checks = this._checks;
    const metas = this._checkMetas;
    let issues: VldIssue[] | null = null;
    for (let i = 0; i < checks.length; i++) {
      if (!checks[i]!(result)) {
        // Zod: every failing check reports, unless one asks to abort.
        const meta = metas?.[i] ?? this._fallbackMeta();
        const issue = this._createCheckIssue(meta, result);
        (issues ??= []).push(issue);
        if (meta.abort === true) {
          markAborted(issue);
          break;
        }
      }
    }
    return issues;
  }

  private _fallbackMeta(): StringCheckMeta {
    return { kind: 'other', message: this.config.errorMessage };
  }

  /**
   * Metas for the checks already present. Checks added without a meta (e.g.
   * startsWith) leave the list missing; pad it with fallback metas so a new
   * meta is appended at its own check's index instead of an earlier one.
   */
  private _metasForExistingChecks(): ReadonlyArray<StringCheckMeta> {
    // Every check-adding method appends its own meta, so the pad fallback is
    // unreachable today; an empty start list is all a first meta needs.
    return this.config.checkMetas ?? [];
  }

  /**
   * Parse and validate a string value without allocating intermediate result objects.
   */
  parse(value: unknown): string {
    if (typeof value !== 'string') {
      throw new VldError([createTypeIssue('string', value, this.config.typeError)]);
    }

    if (this._isSimple) {
      return value;
    }

    return this.parseKnownString(value);
  }

  /**
   * Parse a value that has already passed the string type guard.
   * @internal Used by object validators to avoid duplicate hot-path checks.
   */
  parseKnownString(value: string): string {
    if (this._isSimple) {
      return value;
    }

    const transforms = this._transforms;
    let result = value;

    switch (transforms.length) {
      case 0:
        break;
      case 1:
        result = transforms[0]!(result);
        break;
      case 2:
        result = transforms[1]!(transforms[0]!(result));
        break;
      case 3:
        result = transforms[2]!(transforms[1]!(transforms[0]!(result)));
        break;
      default:
        for (let i = 0; i < transforms.length; i++) {
          result = transforms[i]!(result);
        }
        break;
    }

    const issues = this._runChecks(result);
    if (issues !== null) {
      throw new VldError(issues);
    }
    return result;
  }

  /**
   * Safely parse and validate a string value
   */
  safeParse(value: unknown): ParseResult<string> {
    if (typeof value !== 'string') {
      return {
        success: false,
        error: new VldError([createTypeIssue('string', value, this.config.typeError)]),
      };
    }

    if (this._isSimple) {
      return { success: true, data: value };
    }

    try {
      const result = this.parseKnownString(value);
      return { success: true, data: result };
    } catch (error) {
      if (error instanceof VldError) {
        return { success: false, error };
      }
      return { success: false, error: createStringError((error as Error).message) };
    }
  }

  /**
   * Create a new validator with minimum length constraint
   */
  min(length: number, message?: ErrorParam): VldString {
    return this.derive({
      checks: [...this.config.checks, (v: string) => hasMinLength(v, length)],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringMin(length)),
      jsonSchema: { ...this.config.jsonSchema, minLength: length },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'min',
          value: length,
          message: resolveErrorMessage(message, localized.stringMin(length)),
        },
      ],
    });
  }

  /**
   * Create a new validator with maximum length constraint
   */
  max(length: number, message?: ErrorParam): VldString {
    return this.derive({
      checks: [...this.config.checks, (v: string) => hasMaxLength(v, length)],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringMax(length)),
      jsonSchema: { ...this.config.jsonSchema, maxLength: length },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'max',
          value: length,
          message: resolveErrorMessage(message, localized.stringMax(length)),
        },
      ],
    });
  }

  /**
   * Create a new validator with exact length constraint
   */
  length(length: number, message?: ErrorParam): VldString {
    return this.derive({
      checks: [...this.config.checks, (v: string) => hasExactLength(v, length)],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringLength(length)),
      jsonSchema: { ...this.config.jsonSchema, exactLength: length },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'length',
          value: length,
          message: resolveErrorMessage(message, localized.stringLength(length)),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for valid email format
   */
  email(message?: ErrorParam): VldString {
    return this.derive({
      checks: [...this.config.checks, (v: string) => REGEX_PATTERNS.email.test(v)],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringEmail),
      jsonSchema: {
        ...this.config.jsonSchema,
        format: 'email',
        pattern:
          "^(?:[A-Za-z0-9_'+\\-]+\\.)*[A-Za-z0-9_'+\\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$",
      },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'email',
          message: resolveErrorMessage(message, localized.stringEmail),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for valid URL format
   */
  url(params?: ErrorParam | { hostname?: RegExp; protocol?: RegExp; message?: string }): VldString {
    // Zod accepts every WHATWG-parseable scheme, with optional hostname and
    // protocol constraints.
    const options =
      params !== null &&
      typeof params === 'object' &&
      ('hostname' in params || 'protocol' in params)
        ? params
        : undefined;
    const message = options?.message ?? (params as ErrorParam);
    const check = (value: string): boolean => {
      let parsed: URL | undefined;
      try {
        parsed = new URL(value);
      } catch {
        return false;
      }
      return (
        parsed !== undefined &&
        (!options?.hostname || options.hostname.test(parsed.hostname)) &&
        (!options?.protocol || options.protocol.test(parsed.protocol.slice(0, -1)))
      );
    };
    return this.derive({
      checks: [...this.config.checks, check],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringUrl),
      jsonSchema: { ...this.config.jsonSchema, format: 'uri' },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'url',
          message: resolveErrorMessage(message, localized.stringUrl),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for valid UUID format
   */
  uuid(message?: ErrorParam): VldString {
    return this.derive({
      checks: [...this.config.checks, (v: string) => REGEX_PATTERNS.uuid.test(v)],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringUuid),
      jsonSchema: {
        ...this.config.jsonSchema,
        format: 'uuid',
        pattern: REGEX_PATTERNS.uuid.source,
      },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'uuid',
          message: resolveErrorMessage(message, localized.stringUuid),
        },
      ],
    });
  }

  private _formatCheck(pattern: RegExp, formatName: string, message?: ErrorParam): VldString {
    return this.derive({
      checks: [...this.config.checks, (value: string) => pattern.test(value)],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, `Invalid ${formatName}`),
      jsonSchema: { ...this.config.jsonSchema, format: formatName, pattern: pattern.source },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: formatName,
          pattern: pattern.source,
          flags: pattern.flags,
          message: resolveErrorMessage(message, `Invalid ${formatName}`),
        },
      ],
    });
  }

  uuidv4(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.uuidv4, 'uuid', message);
  }
  uuidv6(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.uuidv6, 'uuid', message);
  }
  uuidv7(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.uuidv7, 'uuid', message);
  }
  emoji(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.emoji, 'emoji', message);
  }
  base64(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.base64, 'base64', message);
  }
  base64url(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.base64url, 'base64url', message);
  }
  jwt(params?: ErrorParam | { alg?: string; message?: string }): VldString {
    // Zod: the header is decoded and validated (alg honoured); JSON Schema
    // carries the jwt format without a pattern.
    const options =
      params !== null && typeof params === 'object' && 'alg' in params ? params : undefined;
    const message = options?.message ?? (params as ErrorParam);
    const alg = options?.alg ?? null;
    return this.derive({
      checks: [...this.config.checks, (value: string) => isValidJwtToken(value, alg)],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, `Invalid jwt`),
      jsonSchema: { ...this.config.jsonSchema, format: 'jwt' },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'jwt',
          message: resolveErrorMessage(message, `Invalid jwt`),
        },
      ],
    });
  }
  nanoid(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.nanoid, 'nanoid', message);
  }
  cuid(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.cuid, 'cuid', message);
  }
  cuid2(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.cuid2, 'cuid2', message);
  }
  ulid(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.ulid, 'ulid', message);
  }
  cidrv4(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.cidrv4, 'cidrv4', message);
  }
  cidrv6(message?: ErrorParam): VldString {
    return this.derive({
      checks: [...this.config.checks, isValidCidrV6],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, 'Invalid cidrv6'),
      jsonSchema: {
        ...this.config.jsonSchema,
        format: 'cidrv6',
        pattern:
          '^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$',
      },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'cidrv6',
          message: resolveErrorMessage(message, 'Invalid cidrv6'),
        },
      ],
    });
  }
  e164(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.e164, 'e164', message);
  }
  xid(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.xid, 'xid', message);
  }
  guid(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.guid, 'guid', message);
  }
  ksuid(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.ksuid, 'ksuid', message);
  }
  date(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.isoDate, 'date', message);
  }
  time(params?: ErrorParam | (ISOTimeOptions & { message?: string })): VldString {
    const options = isoFormatOptions<ISOTimeOptions>(params);
    const pattern =
      options?.precision !== undefined ? FORMAT_REGEXES.time(options) : REGEX_PATTERNS.isoTime;
    // Zod's JSON Schema carries the pattern but no format keyword for time.
    return this.derive({
      checks: [...this.config.checks, (value: string) => pattern.test(value)],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(params as ErrorParam, `Invalid time`),
      jsonSchema: { ...this.config.jsonSchema, pattern: pattern.source },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(params as ErrorParam),
          abort: abortOf(params as ErrorParam),
          kind: 'format',
          format: 'time',
          pattern: pattern.source,
          flags: pattern.flags,
          message: resolveErrorMessage(params as ErrorParam, `Invalid time`),
        },
      ],
    });
  }
  datetime(params?: ErrorParam | (ISODateTimeOptions & { message?: string })): VldString {
    const options = isoFormatOptions<ISODateTimeOptions>(params);
    const pattern = options ? isoDateTimeRegex(options) : isoDateTimeRegex({});
    return this._formatCheck(pattern, 'datetime', params as ErrorParam);
  }
  duration(message?: ErrorParam): VldString {
    return this._formatCheck(REGEX_PATTERNS.isoDuration, 'duration', message);
  }

  /**
   * Create a new validator with regex pattern matching
   */
  regex(pattern: RegExp, message?: ErrorParam): VldString {
    return this.derive({
      checks: [
        ...this.config.checks,
        (v: string) => {
          // A /g or /y pattern keeps lastIndex between calls; reset it so the
          // same input always gets the same answer.
          pattern.lastIndex = 0;
          return pattern.test(v);
        },
      ],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringRegex),
      jsonSchema: { ...this.config.jsonSchema, pattern: pattern.source },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'regex',
          format: 'regex',
          pattern: pattern.source,
          flags: pattern.flags,
          message: resolveErrorMessage(message, localized.stringRegex),
        },
      ],
    });
  }

  /**
   * Create a new validator that trims whitespace
   */
  trim(): VldString {
    return this.derive({
      checks: this.config.checks,
      transforms: [...this.config.transforms, (v: string) => v.trim()],
      errorMessage: this.config.errorMessage,
      jsonSchema: this.config.jsonSchema,
      checkMetas: this.config.checkMetas,
    });
  }

  /**
   * Create a new validator that converts to lowercase
   */
  toLowerCase(): VldString {
    return this.derive({
      checks: this.config.checks,
      transforms: [...this.config.transforms, (v: string) => v.toLowerCase()],
      errorMessage: this.config.errorMessage,
      jsonSchema: this.config.jsonSchema,
      checkMetas: this.config.checkMetas,
    });
  }

  lowercase(message?: ErrorParam): VldString {
    // Zod: lowercase is a check (invalid_format); toLowerCase() transforms.
    return this.derive({
      checks: [...this.config.checks, (v: string) => v === v.toLowerCase()],
      transforms: this.config.transforms,
      errorMessage: this.config.errorMessage,
      jsonSchema: this.config.jsonSchema,
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'lowercase',
          message: resolveErrorMessage(message, 'Invalid lowercase'),
        },
      ],
    });
  }

  /**
   * Create a new validator that converts to uppercase
   */
  toUpperCase(): VldString {
    return this.derive({
      checks: this.config.checks,
      transforms: [...this.config.transforms, (v: string) => v.toUpperCase()],
      errorMessage: this.config.errorMessage,
      jsonSchema: this.config.jsonSchema,
      checkMetas: this.config.checkMetas,
    });
  }

  uppercase(message?: ErrorParam): VldString {
    // Zod: uppercase is a check (invalid_format); toUpperCase() transforms.
    return this.derive({
      checks: [...this.config.checks, (v: string) => v === v.toUpperCase()],
      transforms: this.config.transforms,
      errorMessage: this.config.errorMessage,
      jsonSchema: this.config.jsonSchema,
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'uppercase',
          message: resolveErrorMessage(message, 'Invalid uppercase'),
        },
      ],
    });
  }

  normalize(form?: 'NFC' | 'NFD' | 'NFKC' | 'NFKD'): VldString {
    return this.derive({
      checks: this.config.checks,
      transforms: [...this.config.transforms, (value: string) => value.normalize(form)],
      errorMessage: this.config.errorMessage,
      jsonSchema: this.config.jsonSchema,
      checkMetas: this.config.checkMetas,
    });
  }

  slugify(): VldString {
    return this.derive({
      checks: this.config.checks,
      transforms: [
        ...this.config.transforms,
        (value: string) =>
          value
            .toLowerCase()
            .trim()
            .replace(/[^\w\s-]/g, '')
            .replace(/[\s_-]+/g, '-')
            .replace(/^-+|-+$/g, ''),
      ],
      errorMessage: this.config.errorMessage,
      jsonSchema: this.config.jsonSchema,
      checkMetas: this.config.checkMetas,
    });
  }

  /**
   * Create a new validator that checks if string starts with a substring
   */
  startsWith(str: string, message?: ErrorParam): VldString {
    return this.derive({
      checks: [...this.config.checks, (v: string) => v.startsWith(str)],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringStartsWith(str)),
      jsonSchema: {
        ...this.config.jsonSchema,
        affixes: [...(this.config.jsonSchema?.affixes ?? []), { kind: 'startsWith', value: str }],
      },
      // Zod: affix failures report invalid_format with the affix as format.
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'starts_with',
          message: resolveErrorMessage(message, localized.stringStartsWith(str)),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks if string ends with a substring
   */
  endsWith(str: string, message?: ErrorParam): VldString {
    return this.derive({
      checks: [...this.config.checks, (v: string) => v.endsWith(str)],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringEndsWith(str)),
      jsonSchema: {
        ...this.config.jsonSchema,
        affixes: [...(this.config.jsonSchema?.affixes ?? []), { kind: 'endsWith', value: str }],
      },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'ends_with',
          message: resolveErrorMessage(message, localized.stringEndsWith(str)),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks if string includes a substring
   */
  includes(str: string, message?: ErrorParam | { position?: number; message?: string }): VldString {
    // Zod: `{ position }` starts the search at that index.
    const position =
      typeof message === 'object' &&
      message !== null &&
      typeof (message as { position?: unknown }).position === 'number'
        ? (message as { position: number }).position
        : undefined;
    return this.derive({
      checks: [...this.config.checks, (v: string) => v.includes(str, position)],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message as ErrorParam, localized.stringIncludes(str)),
      jsonSchema: {
        ...this.config.jsonSchema,
        affixes: [...(this.config.jsonSchema?.affixes ?? []), { kind: 'includes', value: str }],
      },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'includes',
          message: resolveErrorMessage(message as ErrorParam, localized.stringIncludes(str)),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for valid IP address (v4 or v6).
   * `{ version: 'v4' | 'v6' }` restricts it to one family (Zod 3's ip()).
   */
  ip(
    message?: ErrorParam | { version?: 'v4' | 'v6'; message?: string; error?: string | ErrorMap }
  ): VldString {
    const version =
      typeof message === 'object' && message !== null
        ? (message as { version?: unknown }).version
        : undefined;
    if (version === 'v4') return this.ipv4(message as ErrorParam);
    if (version === 'v6') return this.ipv6(message as ErrorParam);
    return this.derive({
      checks: [
        ...this.config.checks,
        (v: string) => {
          // Prevent ReDoS: Check length before regex
          if (v.length > 100) return false;
          return REGEX_PATTERNS.ipv4.test(v) || isValidIPv6Address(v);
        },
      ],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringIp),
      jsonSchema: { ...this.config.jsonSchema, format: 'ip' },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'ip',
          message: resolveErrorMessage(message, localized.stringIp),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for valid IPv4 address
   */
  ipv4(message?: ErrorParam): VldString {
    return this.derive({
      checks: [...this.config.checks, (v: string) => REGEX_PATTERNS.ipv4.test(v)],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringIpv4),
      jsonSchema: {
        ...this.config.jsonSchema,
        format: 'ipv4',
        pattern: REGEX_PATTERNS.ipv4.source,
      },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'ipv4',
          message: resolveErrorMessage(message, localized.stringIpv4),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks for valid IPv6 address
   */
  ipv6(message?: ErrorParam): VldString {
    return this.derive({
      checks: [
        ...this.config.checks,
        (v: string) => {
          // Use safe IPv6 validation to prevent ReDoS attacks
          return isValidIPv6Address(v);
        },
      ],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringIpv6),
      jsonSchema: {
        ...this.config.jsonSchema,
        format: 'ipv6',
        pattern:
          '^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$',
      },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'format',
          format: 'ipv6',
          message: resolveErrorMessage(message, localized.stringIpv6),
        },
      ],
    });
  }

  /**
   * Create a new validator that ensures string is not empty
   */
  nonempty(message?: ErrorParam): VldString {
    return this.derive({
      checks: [...this.config.checks, (v: string) => v.length > 0],
      transforms: this.config.transforms,
      errorMessage: resolveErrorMessage(message, localized.stringEmpty),
      jsonSchema: {
        ...this.config.jsonSchema,
        minLength: Math.max(this.config.jsonSchema?.minLength || 0, 1),
      },
      checkMetas: [
        ...this._metasForExistingChecks(),
        {
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          kind: 'min',
          value: 1,
          message: resolveErrorMessage(message, localized.stringEmpty),
        },
      ],
    });
  }
}
