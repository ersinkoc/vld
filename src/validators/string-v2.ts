/**
 * VldStringV2 - OPTIMIZED: check classes return Issue | null (no per-call
 * payload allocation), hot path uses early-return, isSimple is precomputed.
 *
 * Same public API as the legacy VldString.
 */
import {
  VldBase,
  VLD_VALIDATOR_TYPES,
  type ErrorParam,
  type ErrorMap,
  type ParseResult,
  type IssueMessageFn,
  resolveErrorMessage,
  withMessageFn,
  runV2Checks,
} from './base';
import { VldError, createInvalidTypeIssue, getTypeName, type VldIssue } from '../errors-core';
import {
  regexes as REGEX_SOURCES,
  isoDateTimeRegex,
  isoFormatOptions,
  isValidUrl,
  type ISODateTimeOptions,
  type ISOTimeOptions,
} from './string-formats';
import {
  getMessages,
  exactLengthMessage,
  localized,
  regexMessage,
  messageText,
  optionalMessageText,
  type Message,
} from '../locales/runtime';
import {
  codePointLength,
  hasExactLength,
  hasMaxLength,
  hasMinLength,
} from '../utils/string-length';
import { isValidIPv6Address, isValidCidrV6 } from '../utils/ip-validation';

// --------------------------------------------------------------------------
// Check hierarchy - each check returns Issue | null directly (no payload
// allocation). This is the key performance fix over the previous version.
// --------------------------------------------------------------------------

export abstract class VldStringCheck {
  /** Message function of the check's error param, called per issue with the input. */
  messageFn?: IssueMessageFn | undefined;
  /** Zod `abort: true`: a failure stops the checks after this one. */
  abort?: boolean;
  abstract readonly kind: string;
  abstract check(value: string): VldIssue | null;
  abstract meta(): Record<string, any>;
}

export class VldCheckMin extends VldStringCheck {
  readonly kind = 'min';
  constructor(
    readonly length: number,
    private _msg?: Message
  ) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (!hasMinLength(value, this.length)) {
      return {
        code: 'too_small',
        path: [],
        origin: 'string',
        minimum: this.length,
        inclusive: true,
        message: messageText(
          this._msg || `Too small: expected string to have >=${this.length} characters`
        ),
      };
    }
    return null;
  }
  meta() {
    return { kind: 'min', value: this.length, message: optionalMessageText(this._msg) };
  }
}

export class VldCheckMax extends VldStringCheck {
  readonly kind = 'max';
  constructor(
    readonly length: number,
    private _msg?: Message
  ) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (!hasMaxLength(value, this.length)) {
      return {
        code: 'too_big',
        path: [],
        origin: 'string',
        maximum: this.length,
        inclusive: true,
        message: messageText(
          this._msg || `Too big: expected string to have <=${this.length} characters`
        ),
      };
    }
    return null;
  }
  meta() {
    return { kind: 'max', value: this.length, message: optionalMessageText(this._msg) };
  }
}

export class VldCheckLength extends VldStringCheck {
  readonly kind = 'length';
  constructor(
    readonly length: number,
    private _msg?: Message
  ) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    // Zod: a length mismatch reports too_small when short and too_big when long.
    if (!hasExactLength(value, this.length)) {
      return codePointLength(value) < this.length
        ? {
            code: 'too_small',
            path: [],
            origin: 'string',
            minimum: this.length,
            inclusive: true,
            exact: true,
            message: exactLengthMessage(
              this._msg ?? localized.stringLength(this.length),
              'string',
              this.length,
              true
            ),
          }
        : {
            code: 'too_big',
            path: [],
            origin: 'string',
            maximum: this.length,
            inclusive: true,
            exact: true,
            message: exactLengthMessage(
              this._msg ?? localized.stringLength(this.length),
              'string',
              this.length,
              false
            ),
          };
    }
    return null;
  }
  meta() {
    return { kind: 'length', value: this.length, message: optionalMessageText(this._msg) };
  }
}

export class VldCheckEmail extends VldStringCheck {
  readonly kind = 'format';
  private static RE = REGEX_SOURCES.email;
  constructor(private _msg?: Message) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (!VldCheckEmail.RE.test(value)) {
      return {
        code: 'invalid_format',
        path: [],
        origin: 'string',
        format: 'email',
        message: messageText(this._msg || 'Invalid email'),
      };
    }
    return null;
  }
  meta() {
    return { kind: 'format', format: 'email', message: optionalMessageText(this._msg) };
  }
}

export class VldCheckUrl extends VldStringCheck {
  readonly kind = 'format';
  constructor(private _msg?: Message) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (!isValidUrl(value)) {
      return {
        code: 'invalid_format',
        path: [],
        origin: 'string',
        format: 'url',
        message: messageText(this._msg || 'Invalid url'),
      };
    }
    return null;
  }
  meta() {
    return { kind: 'format', format: 'url', message: optionalMessageText(this._msg) };
  }
}

export class VldCheckUuid extends VldStringCheck {
  readonly kind = 'format';
  private static RE = REGEX_SOURCES.uuid();
  constructor(private _msg?: Message) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (!VldCheckUuid.RE.test(value)) {
      return {
        code: 'invalid_format',
        path: [],
        origin: 'string',
        format: 'uuid',
        message: messageText(this._msg || 'Invalid uuid'),
      };
    }
    return null;
  }
  meta() {
    return { kind: 'format', format: 'uuid', message: optionalMessageText(this._msg) };
  }
}

export class VldCheckRegex extends VldStringCheck {
  readonly kind = 'regex';
  constructor(
    readonly pattern: RegExp,
    private _msg?: Message
  ) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    this.pattern.lastIndex = 0;
    if (!this.pattern.test(value)) {
      return {
        code: 'invalid_format',
        path: [],
        origin: 'string',
        format: 'regex',
        pattern: this.pattern.toString(),
        message: messageText(this._msg || 'Invalid string: does not match pattern'),
      };
    }
    return null;
  }
  meta() {
    return { kind: 'regex', pattern: this.pattern.source, message: optionalMessageText(this._msg) };
  }
}

export class VldCheckStartsWith extends VldStringCheck {
  readonly kind = 'startsWith';
  constructor(
    readonly prefix: string,
    private _msg?: Message
  ) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (!value.startsWith(this.prefix)) {
      return {
        code: 'invalid_format',
        path: [],
        origin: 'string',
        format: 'starts_with',
        message: messageText(this._msg || `Invalid string: must start with "${this.prefix}"`),
      };
    }
    return null;
  }
  meta() {
    return { kind: 'startsWith', value: this.prefix, message: optionalMessageText(this._msg) };
  }
}

export class VldCheckEndsWith extends VldStringCheck {
  readonly kind = 'endsWith';
  constructor(
    readonly suffix: string,
    private _msg?: Message
  ) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (!value.endsWith(this.suffix)) {
      return {
        code: 'invalid_format',
        path: [],
        origin: 'string',
        format: 'ends_with',
        message: messageText(this._msg || `Invalid string: must end with "${this.suffix}"`),
      };
    }
    return null;
  }
  meta() {
    return { kind: 'endsWith', value: this.suffix, message: optionalMessageText(this._msg) };
  }
}

export class VldCheckIncludes extends VldStringCheck {
  readonly kind = 'includes';
  constructor(
    readonly substring: string,
    private _msg?: Message,
    readonly position?: number
  ) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (!value.includes(this.substring, this.position)) {
      return {
        code: 'invalid_format',
        path: [],
        origin: 'string',
        format: 'includes',
        message: messageText(this._msg || `Invalid string: must include "${this.substring}"`),
      };
    }
    return null;
  }
  meta() {
    return {
      kind: 'includes',
      value: this.substring,
      position: this.position,
      message: optionalMessageText(this._msg),
    };
  }
}

export class VldCheckRegexFormat extends VldStringCheck {
  readonly kind = 'format';
  constructor(
    readonly pattern: RegExp,
    readonly formatName: string,
    private _msg?: Message
  ) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (!this.pattern.test(value)) {
      return {
        code: 'invalid_format',
        path: [],
        origin: 'string',
        format: this.formatName,
        pattern: this.pattern.source,
        message: messageText(this._msg || `Invalid ${this.formatName}`),
      };
    }
    return null;
  }
  meta() {
    return {
      kind: 'format',
      format: this.formatName,
      pattern: this.pattern.source,
      message: optionalMessageText(this._msg),
    };
  }
}

export class VldCheckIp extends VldStringCheck {
  readonly kind = 'format';
  private static V4 =
    /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  constructor(private _msg?: Message) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (value.length > 100 || !(VldCheckIp.V4.test(value) || isValidIPv6Address(value))) {
      return {
        code: 'invalid_format',
        path: [],
        origin: 'string',
        format: 'ip',
        message: messageText(this._msg || 'Invalid ip'),
      };
    }
    return null;
  }
  meta() {
    return { kind: 'format', format: 'ip', message: optionalMessageText(this._msg) };
  }
}

export class VldCheckIpv4 extends VldStringCheck {
  readonly kind = 'format';
  private static RE = REGEX_SOURCES.ipv4;
  constructor(private _msg?: Message) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (!VldCheckIpv4.RE.test(value)) {
      return {
        code: 'invalid_format',
        path: [],
        origin: 'string',
        format: 'ipv4',
        message: messageText(this._msg || 'Invalid ipv4'),
      };
    }
    return null;
  }
  meta() {
    return { kind: 'format', format: 'ipv4', message: optionalMessageText(this._msg) };
  }
}

export class VldCheckIpv6 extends VldStringCheck {
  readonly kind = 'format';
  constructor(private _msg?: Message) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (!isValidIPv6Address(value)) {
      return {
        code: 'invalid_format',
        path: [],
        origin: 'string',
        format: 'ipv6',
        message: messageText(this._msg || 'Invalid ipv6'),
      };
    }
    return null;
  }
  meta() {
    return { kind: 'format', format: 'ipv6', message: optionalMessageText(this._msg) };
  }
}

export class VldCheckCidrV6 extends VldStringCheck {
  readonly kind = 'format';
  constructor(private _msg?: Message) {
    super();
  }
  get message() {
    return optionalMessageText(this._msg);
  }
  check(value: string): VldIssue | null {
    if (!isValidCidrV6(value)) {
      return {
        code: 'invalid_format',
        path: [],
        origin: 'string',
        format: 'cidrv6',
        message: messageText(this._msg || 'Invalid cidrv6'),
      };
    }
    return null;
  }
  meta() {
    return { kind: 'format', format: 'cidrv6', message: optionalMessageText(this._msg) };
  }
}

// --------------------------------------------------------------------------
// Def shape - precomputes isSimple for hot-path branching
// --------------------------------------------------------------------------

export interface VldStringDef {
  readonly type: 'string';
  readonly checks: ReadonlyArray<VldStringCheck>;
  readonly transforms: ReadonlyArray<(v: string) => string>;
  readonly jsonSchema?:
    | { minLength?: number; maxLength?: number; format?: string; pattern?: string }
    | undefined;
  readonly errorMessage?: Message | undefined;
  readonly isSimple: boolean;
}

const EMPTY_STRING_DEF: VldStringDef = Object.freeze({
  type: 'string',
  checks: Object.freeze([]),
  transforms: Object.freeze([]),
  isSimple: true,
});

function buildDef(
  checks: ReadonlyArray<VldStringCheck>,
  transforms: ReadonlyArray<(v: string) => string>,
  jsonSchema: VldStringDef['jsonSchema'],
  errorMessage: Message | undefined
): VldStringDef {
  return Object.freeze({
    type: 'string' as const,
    checks,
    transforms,
    jsonSchema,
    errorMessage,
    isSimple: checks.length === 0 && transforms.length === 0,
  });
}

// --------------------------------------------------------------------------
// VldStringV2 - public class with optimized hot path
// --------------------------------------------------------------------------

export class VldStringV2 extends VldBase<string, string> {
  readonly __def: VldStringDef;

  constructor(def: VldStringDef = EMPTY_STRING_DEF) {
    super(VLD_VALIDATOR_TYPES.STRING);
    this.__def = def;
  }

  static create(): VldStringV2 {
    return new VldStringV2(EMPTY_STRING_DEF);
  }

  // Public discriminators used by VldObject / VldArray fast-path dispatch
  get isSimple(): boolean {
    return this.__def.isSimple;
  }
  get minLength(): number | null {
    return this.__def.jsonSchema?.minLength ?? null;
  }
  get maxLength(): number | null {
    return this.__def.jsonSchema?.maxLength ?? null;
  }
  get getFormat(): string | null {
    return this.__def.jsonSchema?.format ?? null;
  }
  get isCoercion(): boolean {
    return this.validatorType === VLD_VALIDATOR_TYPES.COERCE_STRING;
  }

  parse(value: unknown): string {
    if (typeof value !== 'string') {
      throw new VldError([
        createInvalidTypeIssue(
          'string',
          getTypeName(value),
          optionalMessageText(this.__def.errorMessage)
        ),
      ]);
    }
    if (this.__def.isSimple) return value;
    return this.parseKnownString(value);
  }

  /** Hot path - early-return, no payload allocation. */
  parseKnownString(value: string): string {
    const def = this.__def;
    const transforms = def.transforms;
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
        for (let i = 0; i < transforms.length; i++) result = transforms[i]!(result);
    }
    const checks = def.checks;
    const issues = runV2Checks(checks, result);
    if (issues !== null) throw new VldError(issues);
    return result;
  }

  safeParse(value: unknown): ParseResult<string> {
    try {
      return { success: true, data: this.parse(value) };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof VldError
            ? error
            : new VldError([
                {
                  code: 'custom',
                  path: [],
                  message: error instanceof Error ? error.message : String(error),
                },
              ]),
      };
    }
  }

  protected withDef(def: Partial<VldStringDef> & { type: 'string' }): VldStringV2 {
    const merged = buildDef(
      def.checks ?? this.__def.checks,
      def.transforms ?? this.__def.transforms,
      def.jsonSchema ?? this.__def.jsonSchema,
      def.errorMessage ?? this.__def.errorMessage
    );
    return new (this.constructor as any)(merged);
  }

  min(length: number, message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckMin(length, resolveErrorMessage(message, localized.stringMin(length))),
          message
        ),
      ],
      jsonSchema: { ...this.__def.jsonSchema, minLength: length },
    });
  }
  max(length: number, message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckMax(length, resolveErrorMessage(message, localized.stringMax(length))),
          message
        ),
      ],
      jsonSchema: { ...this.__def.jsonSchema, maxLength: length },
    });
  }
  length(length: number, message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckLength(length, resolveErrorMessage(message, localized.stringLength(length))),
          message
        ),
      ],
      jsonSchema: { ...this.__def.jsonSchema, exactLength: length } as any,
    });
  }
  email(message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckEmail(resolveErrorMessage(message, localized.stringEmail)),
          message
        ),
      ],
      jsonSchema: { ...this.__def.jsonSchema, format: 'email' },
    });
  }
  url(message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(new VldCheckUrl(resolveErrorMessage(message, localized.stringUrl)), message),
      ],
      jsonSchema: { ...this.__def.jsonSchema, format: 'uri' },
    });
  }
  uuid(message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckUuid(resolveErrorMessage(message, localized.stringUuid)),
          message
        ),
      ],
      jsonSchema: { ...this.__def.jsonSchema, format: 'uuid' },
    });
  }
  regex(pattern: RegExp, message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckRegex(pattern, resolveErrorMessage(message, regexMessage(pattern))),
          message
        ),
      ],
      jsonSchema: { ...this.__def.jsonSchema, pattern: pattern.source },
    });
  }
  trim(): VldStringV2 {
    return this.withDef({
      type: 'string',
      transforms: [...this.__def.transforms, (v) => v.trim()],
    });
  }
  toLowerCase(): VldStringV2 {
    return this.withDef({
      type: 'string',
      transforms: [...this.__def.transforms, (v) => v.toLowerCase()],
    });
  }
  /** Zod: a check (invalid_format), unlike toLowerCase() which transforms. */
  lowercase(message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckRegexFormat(
            /^[^A-Z]*$/,
            'lowercase',
            resolveErrorMessage(message, 'Invalid lowercase')
          ),
          message
        ),
      ],
    });
  }
  toUpperCase(): VldStringV2 {
    return this.withDef({
      type: 'string',
      transforms: [...this.__def.transforms, (v) => v.toUpperCase()],
    });
  }
  /** Zod: a check (invalid_format), unlike toUpperCase() which transforms. */
  uppercase(message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckRegexFormat(
            /^[^a-z]*$/,
            'uppercase',
            resolveErrorMessage(message, 'Invalid uppercase')
          ),
          message
        ),
      ],
    });
  }
  normalize(form?: 'NFC' | 'NFD' | 'NFKC' | 'NFKD'): VldStringV2 {
    return this.withDef({
      type: 'string',
      transforms: [...this.__def.transforms, (v) => v.normalize(form)],
    });
  }
  slugify(): VldStringV2 {
    return this.withDef({
      type: 'string',
      transforms: [
        ...this.__def.transforms,
        (v) =>
          v
            .toLowerCase()
            .trim()
            .replace(/[^\w\s-]/g, '')
            .replace(/[\s_-]+/g, '-')
            .replace(/^-+|-+$/g, ''),
      ],
    });
  }
  startsWith(str: string, message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckStartsWith(
            str,
            resolveErrorMessage(message, localized.stringStartsWith(str))
          ),
          message
        ),
      ],
    });
  }
  endsWith(str: string, message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckEndsWith(str, resolveErrorMessage(message, localized.stringEndsWith(str))),
          message
        ),
      ],
    });
  }
  includes(
    str: string,
    message?: ErrorParam | { position?: number; message?: string }
  ): VldStringV2 {
    // Zod: `{ position }` starts the search at that index.
    const position =
      typeof message === 'object' &&
      message !== null &&
      typeof (message as { position?: unknown }).position === 'number'
        ? (message as { position: number }).position
        : undefined;
    const msg = resolveErrorMessage(message as ErrorParam, localized.stringIncludes(str));
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(new VldCheckIncludes(str, msg, position), message),
      ],
    });
  }
  /** IPv4 or IPv6; `{ version: 'v4' | 'v6' }` restricts it to one family (Zod 3's ip()). */
  ip(
    message?: ErrorParam | { version?: 'v4' | 'v6'; message?: string; error?: string | ErrorMap }
  ): VldStringV2 {
    const version =
      typeof message === 'object' && message !== null
        ? (message as { version?: unknown }).version
        : undefined;
    if (version === 'v4') return this.ipv4(message as ErrorParam);
    if (version === 'v6') return this.ipv6(message as ErrorParam);
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(new VldCheckIp(resolveErrorMessage(message, localized.stringIp)), message),
      ],
      jsonSchema: { ...this.__def.jsonSchema, format: 'ip' },
    });
  }
  ipv4(message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckIpv4(resolveErrorMessage(message, localized.stringIpv4)),
          message
        ),
      ],
      jsonSchema: { ...this.__def.jsonSchema, format: 'ipv4' },
    });
  }
  ipv6(message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckIpv6(resolveErrorMessage(message, localized.stringIpv6)),
          message
        ),
      ],
      jsonSchema: { ...this.__def.jsonSchema, format: 'ipv6' },
    });
  }
  nonempty(message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckMin(1, resolveErrorMessage(message, localized.stringEmpty)),
          message
        ),
      ],
      jsonSchema: {
        ...this.__def.jsonSchema,
        minLength: Math.max(this.__def.jsonSchema?.minLength || 0, 1),
      },
    });
  }
  private addFormat(pattern: RegExp, formatName: string, message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(
          new VldCheckRegexFormat(
            pattern,
            formatName,
            resolveErrorMessage(message, `Invalid ${formatName}`)
          ),
          message
        ),
      ],
      jsonSchema: { ...this.__def.jsonSchema, format: formatName, pattern: pattern.source },
    });
  }
  uuidv4(message?: ErrorParam): VldStringV2 {
    return this.addFormat(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      'uuid',
      message
    );
  }
  uuidv6(message?: ErrorParam): VldStringV2 {
    return this.addFormat(
      /^[0-9a-f]{8}-[0-9a-f]{4}-6[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      'uuid',
      message
    );
  }
  uuidv7(message?: ErrorParam): VldStringV2 {
    return this.addFormat(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      'uuid',
      message
    );
  }
  emoji(message?: ErrorParam): VldStringV2 {
    return this.addFormat(REGEX_SOURCES.emoji(), 'emoji', message);
  }
  base64(message?: ErrorParam): VldStringV2 {
    return this.addFormat(
      /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/,
      'base64',
      message
    );
  }
  base64url(message?: ErrorParam): VldStringV2 {
    return this.addFormat(REGEX_SOURCES.base64url, 'base64url', message);
  }
  jwt(message?: ErrorParam): VldStringV2 {
    return this.addFormat(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/, 'jwt', message);
  }
  nanoid(message?: ErrorParam): VldStringV2 {
    return this.addFormat(/^[A-Za-z0-9_-]{21}$/, 'nanoid', message);
  }
  cuid(message?: ErrorParam): VldStringV2 {
    return this.addFormat(/^c[^\s-]{8,}$/i, 'cuid', message);
  }
  cuid2(message?: ErrorParam): VldStringV2 {
    return this.addFormat(/^[0-9a-z]+$/, 'cuid2', message);
  }
  ulid(message?: ErrorParam): VldStringV2 {
    return this.addFormat(REGEX_SOURCES.ulid, 'ulid', message);
  }
  cidrv4(message?: ErrorParam): VldStringV2 {
    return this.addFormat(REGEX_SOURCES.cidrv4, 'cidrv4', message);
  }
  cidrv6(message?: ErrorParam): VldStringV2 {
    return this.withDef({
      type: 'string',
      checks: [
        ...this.__def.checks,
        withMessageFn(new VldCheckCidrV6(resolveErrorMessage(message, 'Invalid cidrv6')), message),
      ],
      jsonSchema: { ...this.__def.jsonSchema, format: 'cidrv6' },
    });
  }
  e164(message?: ErrorParam): VldStringV2 {
    return this.addFormat(REGEX_SOURCES.e164, 'e164', message);
  }
  xid(message?: ErrorParam): VldStringV2 {
    return this.addFormat(REGEX_SOURCES.xid, 'xid', message);
  }
  guid(message?: ErrorParam): VldStringV2 {
    return this.addFormat(
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/i,
      'guid',
      message
    );
  }
  ksuid(message?: ErrorParam): VldStringV2 {
    return this.addFormat(/^[0-9A-Za-z]{27}$/, 'ksuid', message);
  }
  date(message?: ErrorParam): VldStringV2 {
    return this.addFormat(REGEX_SOURCES.date, 'date', message);
  }
  time(params?: ErrorParam | (ISOTimeOptions & { message?: string })): VldStringV2 {
    const options = isoFormatOptions<ISOTimeOptions>(params);
    return this.addFormat(
      options?.precision !== undefined
        ? REGEX_SOURCES.time(options)
        : /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/,
      'time',
      params as ErrorParam
    );
  }
  datetime(params?: ErrorParam | (ISODateTimeOptions & { message?: string })): VldStringV2 {
    return this.addFormat(
      isoDateTimeRegex(isoFormatOptions<ISODateTimeOptions>(params)),
      'datetime',
      params as ErrorParam
    );
  }
  duration(message?: ErrorParam): VldStringV2 {
    return this.addFormat(REGEX_SOURCES.duration, 'duration', message);
  }
}

// --------------------------------------------------------------------------
// VldCoerceStringV2
// --------------------------------------------------------------------------

export class VldCoerceStringV2 extends VldStringV2 {
  constructor(def: VldStringDef = EMPTY_STRING_DEF) {
    super(def);
    (this as any).validatorType = VLD_VALIDATOR_TYPES.COERCE_STRING;
  }

  static override create(): VldCoerceStringV2 {
    return new VldCoerceStringV2();
  }

  override parse(value: unknown): string {
    let coerced: string;
    if (typeof value === 'string') coerced = value;
    else if (typeof value === 'number') coerced = String(value);
    else if (typeof value === 'boolean') coerced = value ? 'true' : 'false';
    else if (typeof value === 'bigint') coerced = value.toString();
    else if (typeof value === 'symbol') coerced = String(value);
    else if (value === null || value === undefined) {
      throw new Error(getMessages().coercionFailed('string', value));
    } else if (value instanceof Date) coerced = value.toISOString();
    else if (Array.isArray(value)) coerced = value.join(',');
    else if (value instanceof RegExp) coerced = value.toString();
    else if (value instanceof Error) coerced = value.message || value.toString();
    // eslint-disable-next-line @typescript-eslint/no-base-to-string -- input of any type is coerced, as String() does
    else coerced = String(value);

    if (coerced.length > 1000000) {
      throw new Error(getMessages().coercionFailed('string', value));
    }
    // eslint-disable-next-line no-control-regex
    const sanitized = coerced.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    return super.parse(sanitized);
  }
}
