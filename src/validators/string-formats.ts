/**
 * Top-level string format validators
 * Part of Zod 4 API parity implementation
 * Provides convenient validators for common string formats
 */

import {
  VldBase,
  VLD_VALIDATOR_TYPES,
  resolveErrorMessage,
  messageFnOf,
  applyIssueMessage,
  abortOf,
  markAborted,
  isAborted,
  ensureVldError,
  type ErrorParam,
  type IssueMessageFn,
} from './base';
import {
  codePointLength,
  hasExactLength,
  hasMaxLength,
  hasMinLength,
} from '../utils/string-length';
import {
  getMessages,
  exactLengthMessage,
  localized,
  regexMessage,
  messageText,
  type Message,
} from '../locales/runtime';
import { isValidCidrV6, isValidIPv6Address } from '../utils/ip-validation';
import { VldError, getTypeName, createInvalidTypeIssue, type VldIssue } from '../errors-core';
import type { ParseResult } from './base';

export type UUIDVersion = 'v1' | 'v2' | 'v3' | 'v4' | 'v5' | 'v6' | 'v7' | 'v8';

export interface URLFormatOptions {
  hostname?: RegExp;
  normalize?: boolean;
  protocol?: RegExp;
}

export { isValidJwtToken, isoDateTimeRegex, isoFormatOptions, regexes } from './regexes';
export type { ISODateTimeOptions, ISOTimeOptions, RegexNamespace } from './regexes';

import {
  isoDateTimeRegex,
  isValidJwtToken,
  regexes as REGEXES,
  testRegex,
  uuidRegex,
  type ISODateTimeOptions,
  type ISOTimeOptions,
} from './regexes';

/** A chained string constraint: the issue to report when `value` fails, else null. */
export type FormatCheck = (value: string) => VldIssue | null;
/** A chained string transform (trim, toLowerCase, ...). */
export type FormatTransform = (value: string) => string;

const NO_CHECKS: ReadonlyArray<FormatCheck> = [];
const NO_TRANSFORMS: ReadonlyArray<FormatTransform> = [];

function tooSmallIssue(minimum: number, message: Message, exact?: boolean): VldIssue {
  return {
    code: 'too_small',
    path: [],
    origin: 'string',
    minimum,
    inclusive: true,
    ...(exact === undefined ? {} : { exact }),
    message: messageText(message),
  };
}

function tooBigIssue(maximum: number, message: Message, exact?: boolean): VldIssue {
  return {
    code: 'too_big',
    path: [],
    origin: 'string',
    maximum,
    inclusive: true,
    ...(exact === undefined ? {} : { exact }),
    message: messageText(message),
  };
}

function formatCheckIssue(format: string, message: Message, pattern?: string): VldIssue {
  const issue: VldIssue = {
    code: 'invalid_format',
    path: [],
    origin: 'string',
    format,
    message: messageText(message),
  };
  if (pattern !== undefined) issue.pattern = pattern;
  return issue;
}

/**
 * Generic string format validator.
 *
 * Zod's `z.email()`, `z.uuid()` and friends are string schemas, so every
 * `ZodString` method chains onto them (`z.email().min(5).trim()`). The chained
 * constraints are kept as plain closures: the format check always runs first,
 * then the transforms, then the added checks - the same order VldString uses.
 */
export class VldStringFormat extends VldBase<unknown, string> {
  public constructor(
    public readonly _format: string,
    public readonly _validator: (value: string) => boolean,
    public readonly _errorMessage?: string,
    private readonly _normalize: (value: string) => string = (value) => value,
    private readonly _pattern?: string | RegExp,
    private readonly _checks: ReadonlyArray<FormatCheck> = NO_CHECKS,
    private readonly _transforms: ReadonlyArray<FormatTransform> = NO_TRANSFORMS,
    /** Message function of the format's error param, called per issue with the input. */
    private readonly _messageFn?: IssueMessageFn,
    /** Zod `abort: true` on the format: a failure stops the chained checks. */
    private readonly _abort: boolean = false,
    /** Zod `minLength` getter: largest lower bound of the chained min/length checks. */
    private readonly _minLength: number | null = null,
    /** Zod `maxLength` getter: smallest upper bound of the chained max/length checks. */
    private readonly _maxLength: number | null = null
  ) {
    super(VLD_VALIDATOR_TYPES.STRING_FORMAT);
  }

  /** JSON Schema uses the source only. Issues retain delimiters and flags. */
  get _patternSource(): string | undefined {
    return this._pattern instanceof RegExp ? this._pattern.source : this._pattern;
  }

  /** Zod: the format name (e.g. 'email', 'uuid', 'date'). */
  get format(): string {
    return this._format;
  }

  /** Zod: largest lower bound across the chained min/length checks. */
  get minLength(): number | null {
    return this._minLength;
  }

  /** Zod: smallest upper bound across the chained max/length checks. */
  get maxLength(): number | null {
    return this._maxLength;
  }

  static create(
    format: string,
    validator: (value: string) => boolean,
    errorMessage?: string,
    normalize?: (value: string) => string,
    patternSource?: string | RegExp
  ): VldStringFormat {
    return new VldStringFormat(format, validator, errorMessage, normalize, patternSource);
  }

  /**
   * @internal Re-create this format with the custom message carried by Zod-style
   * params (`'msg'`, `{ message }`, `{ error }`); other params leave it as is.
   */
  _withMessage(params: unknown): VldStringFormat {
    if (params === undefined || params === null) return this;
    const message = resolveErrorMessage(params as ErrorParam, '', {
      code: 'invalid_format',
      origin: 'string',
      format: this._format,
    });
    const messageFn = messageFnOf(params as ErrorParam);
    const abort = abortOf(params);
    return message || messageFn || abort
      ? new VldStringFormat(
          this._format,
          this._validator,
          message || this._errorMessage,
          this._normalize,
          this._pattern,
          this._checks,
          this._transforms,
          messageFn,
          abort,
          this._minLength,
          this._maxLength
        )
      : this;
  }

  private _withCheck(
    abort: boolean,
    check: FormatCheck,
    bounds?: { min?: number; max?: number }
  ): VldStringFormat {
    // An aborting check marks its issue, which stops the checks after it.
    const run: FormatCheck = abort
      ? (value) => {
          const issue = check(value);
          return issue === null ? null : markAborted(issue);
        }
      : check;
    const min = bounds?.min;
    const max = bounds?.max;
    const nextMin =
      min === undefined
        ? this._minLength
        : this._minLength === null
          ? min
          : Math.max(this._minLength, min);
    const nextMax =
      max === undefined
        ? this._maxLength
        : this._maxLength === null
          ? max
          : Math.min(this._maxLength, max);
    return new VldStringFormat(
      this._format,
      this._validator,
      this._errorMessage,
      this._normalize,
      this._pattern,
      [...this._checks, run],
      this._transforms,
      this._messageFn,
      this._abort,
      nextMin,
      nextMax
    );
  }

  private _withTransform(transform: FormatTransform): VldStringFormat {
    return new VldStringFormat(
      this._format,
      this._validator,
      this._errorMessage,
      this._normalize,
      this._pattern,
      this._checks,
      [...this._transforms, transform],
      this._messageFn,
      this._abort,
      this._minLength,
      this._maxLength
    );
  }

  /** Zod: minimum length in code points. */
  min(length: number, message?: ErrorParam): VldStringFormat {
    const text = resolveErrorMessage(message, localized.stringMin(length));
    const fn = messageFnOf(message);
    return this._withCheck(
      abortOf(message),
      (value) =>
        hasMinLength(value, length)
          ? null
          : applyIssueMessage(tooSmallIssue(length, text), fn, value),
      { min: length }
    );
  }

  /** Zod: maximum length in code points. */
  max(length: number, message?: ErrorParam): VldStringFormat {
    const text = resolveErrorMessage(message, localized.stringMax(length));
    const fn = messageFnOf(message);
    return this._withCheck(
      abortOf(message),
      (value) =>
        hasMaxLength(value, length)
          ? null
          : applyIssueMessage(tooBigIssue(length, text), fn, value),
      { max: length }
    );
  }

  /** Zod: exact length in code points. */
  length(length: number, message?: ErrorParam): VldStringFormat {
    const text = resolveErrorMessage(message, localized.stringLength(length));
    const fn = messageFnOf(message);
    return this._withCheck(
      abortOf(message),
      (value) => {
        if (hasExactLength(value, length)) return null;
        return applyIssueMessage(
          codePointLength(value) < length
            ? tooSmallIssue(length, exactLengthMessage(text, 'string', length, true), true)
            : tooBigIssue(length, exactLengthMessage(text, 'string', length, false), true),
          fn,
          value
        );
      },
      { min: length, max: length }
    );
  }

  /** Zod: at least one character. */
  nonempty(message?: ErrorParam): VldStringFormat {
    const text = resolveErrorMessage(message, localized.stringEmpty);
    const fn = messageFnOf(message);
    return this._withCheck(
      abortOf(message),
      (value) => (value.length > 0 ? null : applyIssueMessage(tooSmallIssue(1, text), fn, value)),
      { min: 1 }
    );
  }

  regex(pattern: RegExp, message?: ErrorParam): VldStringFormat {
    const text = resolveErrorMessage(message, regexMessage(pattern));
    const fn = messageFnOf(message);
    const source = pattern.toString();
    return this._withCheck(abortOf(message), (value) => {
      // A /g or /y pattern keeps lastIndex between calls; reset it so the same
      // input always gets the same answer.
      pattern.lastIndex = 0;
      return pattern.test(value)
        ? null
        : applyIssueMessage(formatCheckIssue('regex', text, source), fn, value);
    });
  }

  startsWith(str: string, message?: ErrorParam): VldStringFormat {
    const text = resolveErrorMessage(message, localized.stringStartsWith(str));
    const fn = messageFnOf(message);
    return this._withCheck(abortOf(message), (value) =>
      value.startsWith(str)
        ? null
        : applyIssueMessage(formatCheckIssue('starts_with', text), fn, value)
    );
  }

  endsWith(str: string, message?: ErrorParam): VldStringFormat {
    const text = resolveErrorMessage(message, localized.stringEndsWith(str));
    const fn = messageFnOf(message);
    return this._withCheck(abortOf(message), (value) =>
      value.endsWith(str) ? null : applyIssueMessage(formatCheckIssue('ends_with', text), fn, value)
    );
  }

  includes(
    str: string,
    message?: ErrorParam | { position?: number; message?: string }
  ): VldStringFormat {
    const position =
      typeof message === 'object' &&
      message !== null &&
      typeof (message as { position?: unknown }).position === 'number'
        ? (message as { position: number }).position
        : undefined;
    const text = resolveErrorMessage(message as ErrorParam, localized.stringIncludes(str));
    const fn = messageFnOf(message as ErrorParam);
    return this._withCheck(abortOf(message), (value) =>
      value.includes(str, position)
        ? null
        : applyIssueMessage(formatCheckIssue('includes', text), fn, value)
    );
  }

  /** Zod: a check (invalid_format), unlike toLowerCase() which transforms. */
  lowercase(message?: ErrorParam): VldStringFormat {
    const text = resolveErrorMessage(message, 'Invalid lowercase');
    const fn = messageFnOf(message);
    return this._withCheck(abortOf(message), (value) =>
      value === value.toLowerCase()
        ? null
        : applyIssueMessage(formatCheckIssue('lowercase', text), fn, value)
    );
  }

  /** Zod: a check (invalid_format), unlike toUpperCase() which transforms. */
  uppercase(message?: ErrorParam): VldStringFormat {
    const text = resolveErrorMessage(message, 'Invalid uppercase');
    const fn = messageFnOf(message);
    return this._withCheck(abortOf(message), (value) =>
      value === value.toUpperCase()
        ? null
        : applyIssueMessage(formatCheckIssue('uppercase', text), fn, value)
    );
  }

  trim(): VldStringFormat {
    return this._withTransform((value) => value.trim());
  }

  toLowerCase(): VldStringFormat {
    return this._withTransform((value) => value.toLowerCase());
  }

  toUpperCase(): VldStringFormat {
    return this._withTransform((value) => value.toUpperCase());
  }

  normalize(form?: 'NFC' | 'NFD' | 'NFKC' | 'NFKD'): VldStringFormat {
    return this._withTransform((value) => value.normalize(form));
  }

  slugify(): VldStringFormat {
    return this._withTransform((value) =>
      value
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
    );
  }

  private _createFormatIssue(value: string): VldIssue {
    const issue: VldIssue = {
      code: 'invalid_format',
      path: [],
      origin: 'string',
      format: this._format,
      message:
        this._errorMessage ||
        (this._format === 'email' ? getMessages().stringEmail : `Invalid ${this._format}`),
    };
    if (this._pattern) issue.pattern = this._pattern.toString();
    applyIssueMessage(issue, this._messageFn, value);
    return this._abort ? markAborted(issue) : issue;
  }

  /**
   * Format check first, then the chained transforms, then the chained checks -
   * the same order VldString uses for its own chains. Every failing check
   * reports (Zod), unless one asks to abort. Returns the issues, or the value.
   */
  private _run(value: string): { readonly issues: VldIssue[] } | { readonly value: string } {
    let issues: VldIssue[] | null = null;
    if (!this._validator(value)) {
      issues = [this._createFormatIssue(value)];
      if (this._abort || (this._checks.length === 0 && this._transforms.length === 0))
        return { issues };
    } else if (this._checks.length === 0 && this._transforms.length === 0) {
      return { value: this._normalize(value) };
    }
    let result = value;
    const transforms = this._transforms;
    for (let i = 0; i < transforms.length; i++) {
      result = transforms[i]!(result);
    }
    const checks = this._checks;
    for (let i = 0; i < checks.length; i++) {
      const issue = checks[i]!(result);
      if (issue !== null) {
        (issues ??= []).push(issue);
        if (isAborted(issue)) break;
      }
    }
    return issues === null ? { value: this._normalize(result) } : { issues };
  }

  parse(value: unknown): string {
    if (typeof value !== 'string') {
      throw new VldError([
        createInvalidTypeIssue('string', getTypeName(value), getMessages().invalidString),
      ]);
    }
    const outcome = this._run(value);
    if ('issues' in outcome) throw new VldError(outcome.issues);
    return outcome.value;
  }

  safeParse(value: unknown): ParseResult<string> {
    if (typeof value !== 'string') {
      return {
        success: false,
        error: new VldError([
          createInvalidTypeIssue('string', getTypeName(value), getMessages().invalidString),
        ]),
      };
    }
    try {
      const outcome = this._run(value);
      return 'issues' in outcome
        ? { success: false, error: new VldError(outcome.issues) }
        : { success: true, data: outcome.value };
    } catch (error) {
      return { success: false, error: ensureVldError(error) };
    }
  }
}

export const email = (options?: { pattern?: RegExp }): VldStringFormat => {
  const pattern = options?.pattern ?? REGEXES.email;
  return VldStringFormat.create(
    'email',
    (value) => testRegex(pattern, value),
    undefined,
    undefined,
    pattern
  );
};

// Zod returns an accepted URL trimmed and without ASCII tabs / newlines (which
// the URL parser ignores anyway), or its normalized href with `normalize`.
const cleanUrl = (value: string): string => value.trim().replace(/[\t\n\r]/g, '');

export const url = (options: URLFormatOptions = {}): VldStringFormat => {
  const parseUrl = (value: string): URL | undefined => {
    try {
      return new URL(value);
    } catch {
      return undefined;
    }
  };
  return VldStringFormat.create(
    'url',
    (value) => {
      const parsed = parseUrl(value);
      return (
        parsed !== undefined &&
        (!options.hostname || testRegex(options.hostname, parsed.hostname)) &&
        (!options.protocol || testRegex(options.protocol, parsed.protocol.slice(0, -1)))
      );
    },
    undefined,
    options.normalize ? (value) => new URL(value).href : cleanUrl
  );
};

/**
 * string().url(): any URL the WHATWG parser accepts (Zod accepts every
 * scheme, including mailto:, ftp: and one-letter schemes).
 */
const parsesAsUrl = url()._validator;
export const isValidUrl = (value: string): boolean => parsesAsUrl(value);

export const uuid = (options?: { version?: UUIDVersion }): VldStringFormat => {
  const version = options?.version === undefined ? undefined : Number(options.version.slice(1));
  const pattern = uuidRegex(version);
  return VldStringFormat.create(
    'uuid',
    (value) => testRegex(pattern, value),
    undefined,
    undefined,
    pattern.source
  );
};

export const uuidv4 = (): VldStringFormat =>
  VldStringFormat.create('uuid', (value) => testRegex(REGEXES.uuid4, value));
export const uuidv6 = (): VldStringFormat =>
  VldStringFormat.create('uuid', (value) => testRegex(REGEXES.uuid6, value));
export const uuidv7 = (): VldStringFormat =>
  VldStringFormat.create('uuid', (value) => testRegex(REGEXES.uuid7, value));
export const hostname = (): VldStringFormat =>
  VldStringFormat.create('hostname', (value) => testRegex(REGEXES.hostname, value));
export const emoji = (): VldStringFormat =>
  VldStringFormat.create('emoji', (value) => testRegex(REGEXES.emoji(), value));
export const base64 = (): VldStringFormat =>
  VldStringFormat.create('base64', (value) => testRegex(REGEXES.base64, value));
export const base64url = (): VldStringFormat =>
  VldStringFormat.create('base64url', (value) => testRegex(REGEXES.base64url, value));
export const hex = (): VldStringFormat =>
  VldStringFormat.create('hex', (value) => testRegex(REGEXES.hex, value));
export const jwt = (options?: { alg?: string }): VldStringFormat =>
  VldStringFormat.create('jwt', (value) => isValidJwtToken(value, options?.alg ?? null));
export const nanoid = (): VldStringFormat =>
  VldStringFormat.create('nanoid', (value) => testRegex(REGEXES.nanoid, value));
export const cuid = (): VldStringFormat =>
  VldStringFormat.create('cuid', (value) => testRegex(REGEXES.cuid, value));
export const cuid2 = (): VldStringFormat =>
  VldStringFormat.create('cuid2', (value) => testRegex(REGEXES.cuid2, value));
export const ulid = (): VldStringFormat =>
  VldStringFormat.create('ulid', (value) => testRegex(REGEXES.ulid, value));
export const ipv4 = (): VldStringFormat =>
  VldStringFormat.create(
    'ipv4',
    (value) => testRegex(REGEXES.ipv4, value),
    undefined,
    undefined,
    REGEXES.ipv4.source
  );
export const ipv6 = (): VldStringFormat =>
  VldStringFormat.create(
    'ipv6',
    isValidIPv6Address,
    undefined,
    undefined,
    '^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$'
  );
export const mac = (options?: { delimiter?: string }): VldStringFormat => {
  const pattern = REGEXES.mac(options?.delimiter);
  return VldStringFormat.create('mac', (value) => testRegex(pattern, value));
};
export const cidrv4 = (): VldStringFormat =>
  VldStringFormat.create('cidrv4', (value) => testRegex(REGEXES.cidrv4, value));
// Number('') / Number(' 64') / Number('1e2') / Number('0x40') all parse, so the
// prefix is matched as canonical digits instead.
export const cidrv6 = (): VldStringFormat =>
  VldStringFormat.create(
    'cidrv6',
    isValidCidrV6,
    undefined,
    undefined,
    '^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$'
  );
export const e164 = (): VldStringFormat =>
  VldStringFormat.create('e164', (value) => testRegex(REGEXES.e164, value));
export const xid = (): VldStringFormat =>
  VldStringFormat.create('xid', (value) => testRegex(REGEXES.xid, value));
export const guid = (): VldStringFormat =>
  VldStringFormat.create('guid', (value) => testRegex(REGEXES.guid, value));
// Zod's httpUrl: a URL with an http(s) protocol whose hostname is a domain
// name (a dotted name with a 2-63 letter TLD - not localhost or an IP).
const HTTP_URL_DOMAIN =
  /^(?=.{1,253}$)([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/;
export const httpUrl = (): VldStringFormat =>
  VldStringFormat.create(
    'url',
    url({ protocol: /^https?$/, hostname: HTTP_URL_DOMAIN })._validator,
    undefined,
    cleanUrl
  );
export const ksuid = (): VldStringFormat =>
  VldStringFormat.create('ksuid', (value) => testRegex(REGEXES.ksuid, value));

export const hash = (algorithm: 'md5' | 'sha1' | 'sha256' | 'sha384' | 'sha512'): VldStringFormat =>
  VldStringFormat.create(
    'hash',
    (value) =>
      (REGEXES as unknown as Record<string, RegExp | undefined>)[algorithm]?.test(value) ?? false,
    `Invalid ${algorithm} hash`
  );

// Credit card validation: regex shape check plus Luhn checksum, matching the
// Zod canary contract. The regex is intentionally shape-only (length and
// separators); the Luhn check is not expressible as a pattern.
const CREDIT_CARD_SEPARATORS = /[ -]/g;

function isLuhnValid(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let value = digits.charCodeAt(i) - 48;
    if (double) {
      value *= 2;
      if (value > 9) value -= 9;
    }
    sum += value;
    double = !double;
  }
  return sum % 10 === 0;
}

export function isValidCreditCard(input: string): boolean {
  if (!REGEXES.creditCard.test(input)) return false;
  return isLuhnValid(input.replace(CREDIT_CARD_SEPARATORS, ''));
}

export const creditCard = (params?: { message?: string }): VldStringFormat =>
  VldStringFormat.create(
    'credit_card',
    isValidCreditCard,
    params?.message,
    undefined,
    REGEXES.creditCard.source
  );

// ISO 7064 MOD 97-10 checksum without BigInt, matching the Zod 4.6 contract.
function isIso7064Mod97(iban: string): boolean {
  let remainder = 0;
  const len = iban.length;
  // Rearranged form: BBAN first, then country + check digits.
  for (let i = 4; i < len; i++) {
    const code = iban.charCodeAt(i);
    remainder = (code >= 65 ? remainder * 100 + (code - 55) : remainder * 10 + (code - 48)) % 97;
  }
  for (let i = 0; i < 4; i++) {
    const code = iban.charCodeAt(i);
    remainder = (code >= 65 ? remainder * 100 + (code - 55) : remainder * 10 + (code - 48)) % 97;
  }
  return remainder === 1;
}

export function isValidIBAN(input: string): boolean {
  if (!REGEXES.iban.test(input)) return false;
  return isIso7064Mod97(input);
}

export const iban = (params?: { message?: string }): VldStringFormat =>
  VldStringFormat.create('iban', isValidIBAN, params?.message, undefined, REGEXES.iban.source);

// Zod 4.6 currency-code format: ISO 4217 three-letter codes.
export const currencyCode = (params?: { message?: string }): VldStringFormat =>
  VldStringFormat.create(
    'currency_code',
    (value) => testRegex(REGEXES.currencyCode, value),
    params?.message,
    undefined,
    REGEXES.currencyCode.source
  );

/**
 * Zod 4.6 base64 charset regexes: the 4.6 base64 check validates the
 * character set with these patterns and enforces length/padding in code.
 */
export const base64Charset = /^[0-9a-zA-Z+/]*={0,2}$/;
export const base64urlCharset = /^[A-Za-z0-9_-]*$/;

export const iso = {
  ZodISODate: VldStringFormat,
  ZodISODateTime: VldStringFormat,
  ZodISODuration: VldStringFormat,
  ZodISOTime: VldStringFormat,
  date: () =>
    VldStringFormat.create(
      'date',
      (value) => testRegex(REGEXES.date, value),
      undefined,
      undefined,
      REGEXES.date.source
    ),
  time: (options: ISOTimeOptions = {}) => {
    const pattern = REGEXES.time(options);
    return VldStringFormat.create('time', (value) => testRegex(pattern, value));
  },
  datetime: (options: ISODateTimeOptions = {}) => {
    const pattern = isoDateTimeRegex(options);
    return VldStringFormat.create('datetime', (value) => testRegex(pattern, value));
  },
  dateTime: (options: ISODateTimeOptions = { local: true }) => {
    const pattern = isoDateTimeRegex(options);
    return VldStringFormat.create('datetime', (value) => testRegex(pattern, value));
  },
  duration: () => VldStringFormat.create('duration', (value) => testRegex(REGEXES.duration, value)),
} as const;

export const stringFormat = (
  name: string,
  validator: ((value: string) => boolean) | RegExp
): VldStringFormat => {
  const check =
    validator instanceof RegExp ? (value: string) => testRegex(validator, value) : validator;
  return VldStringFormat.create(name, check);
};
