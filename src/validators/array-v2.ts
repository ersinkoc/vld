/**
 * VldArrayV2 - array validator with single-def + check-class pattern.
 * Public API mirrors the legacy VldArray 1:1. Exposed via v.arrayV2().
 */
import {
  VldBase,
  VLD_VALIDATOR_TYPES,
  type ErrorParam,
  type ParseResult,
  type IssueMessageFn,
  optionalErrorMessage,
  withMessageFn,
  applyIssueMessage,
  failureOf,
  ensureVldError,
} from './base';
import {
  VldError,
  createInvalidTypeIssue,
  getTypeName,
  nestIssues,
  type VldIssue,
} from '../errors-core';
import { VldArray } from './array';

type SimpleItemMode = 'string' | 'number' | 'boolean' | undefined;

export interface VldArrayCheckIssue {
  code: string;
  path: (string | number)[];
  message: string;
  [k: string]: any;
}
export interface VldArrayCheckPayload {
  length: number;
  issues: VldArrayCheckIssue[];
}

export abstract class VldArrayCheck {
  /** Message function of the check's error param, called per issue with the input. */
  messageFn?: IssueMessageFn | undefined;
  /** Zod `abort: true` (accepted; size checks report one issue each). */
  abort?: boolean;
  abstract readonly kind: 'minLength' | 'maxLength' | 'exactLength' | 'nonempty' | 'unique';
  abstract readonly message: string | undefined;
  abstract check(value: { length: number; items?: unknown[] }, payload: VldArrayCheckPayload): void;
  abstract meta(): Record<string, any>;
}

export class VldArrayCheckMin extends VldArrayCheck {
  readonly kind = 'minLength' as const;
  constructor(
    readonly minLength: number,
    msg?: string
  ) {
    super();
    this._msg = msg;
  }
  get message() {
    return this._msg;
  }
  private _msg: string | undefined;
  check(v: { length: number }, p: VldArrayCheckPayload): void {
    if (v.length < this.minLength) {
      p.issues.push({
        code: 'too_small',
        path: [],
        origin: 'array',
        minimum: this.minLength,
        inclusive: true,
        message: this._msg || `Array must have at least ${this.minLength} items`,
      });
    }
  }
  meta() {
    return { kind: 'minLength', value: this.minLength, message: this._msg };
  }
}

export class VldArrayCheckMax extends VldArrayCheck {
  readonly kind = 'maxLength' as const;
  constructor(
    readonly maxLength: number,
    msg?: string
  ) {
    super();
    this._msg = msg;
  }
  get message() {
    return this._msg;
  }
  private _msg: string | undefined;
  check(v: { length: number }, p: VldArrayCheckPayload): void {
    if (v.length > this.maxLength) {
      p.issues.push({
        code: 'too_big',
        path: [],
        origin: 'array',
        maximum: this.maxLength,
        inclusive: true,
        message: this._msg || `Array must have at most ${this.maxLength} items`,
      });
    }
  }
  meta() {
    return { kind: 'maxLength', value: this.maxLength, message: this._msg };
  }
}

export class VldArrayCheckLength extends VldArrayCheck {
  readonly kind = 'exactLength' as const;
  constructor(
    readonly exactLength: number,
    msg?: string
  ) {
    super();
    this._msg = msg;
  }
  get message() {
    return this._msg;
  }
  private _msg: string | undefined;
  check(v: { length: number }, p: VldArrayCheckPayload): void {
    if (v.length !== this.exactLength) {
      p.issues.push({
        code: 'too_big',
        path: [],
        origin: 'array',
        exact: this.exactLength,
        message: this._msg || `Array must have exactly ${this.exactLength} items`,
      });
    }
  }
  meta() {
    return { kind: 'exactLength', value: this.exactLength, message: this._msg };
  }
}

export class VldArrayCheckUnique extends VldArrayCheck {
  readonly kind = 'unique' as const;
  constructor(msg?: string) {
    super();
    this._msg = msg;
  }
  get message() {
    return this._msg;
  }
  private _msg: string | undefined;
  check(v: { length: number; items: unknown[] }, p: VldArrayCheckPayload): void {
    const seen = new Set();
    for (let i = 0; i < v.items.length; i++) {
      const item = v.items[i];
      if (seen.has(item)) {
        p.issues.push({
          code: 'custom',
          path: [i],
          message: this._msg || `Duplicate item at index ${i}`,
        });
        return;
      }
      seen.add(item);
    }
  }
  meta() {
    return { kind: 'unique', message: this._msg };
  }
}

export interface VldArrayDef {
  readonly type: 'array';
  readonly itemValidator: VldBase<unknown, any>;
  readonly checks: ReadonlyArray<VldArrayCheck>;
  readonly simpleItemMode: SimpleItemMode;
  readonly hasUnique: boolean;
  readonly errorMessage?: string;
}

function getSimpleItemMode(v: VldBase<unknown, any>): SimpleItemMode {
  if ((v as any).isSimple !== true) return undefined;
  switch (v.validatorType) {
    case VLD_VALIDATOR_TYPES.STRING:
      return 'string';
    case VLD_VALIDATOR_TYPES.NUMBER:
      return 'number';
    case VLD_VALIDATOR_TYPES.BOOLEAN:
      return 'boolean';
    default:
      return undefined;
  }
}

export class VldArrayV2<T> extends VldBase<unknown[], T[]> {
  readonly __def: VldArrayDef;

  constructor(def: VldArrayDef) {
    super(VLD_VALIDATOR_TYPES.ARRAY);
    this.__def = def;
  }

  static create<T>(itemValidator: VldBase<unknown, T>): VldArrayV2<T> {
    return new VldArrayV2({
      type: 'array',
      itemValidator,
      checks: Object.freeze([]),
      simpleItemMode: getSimpleItemMode(itemValidator),
      hasUnique: false,
    });
  }

  get element(): VldBase<unknown, T> {
    return this.__def.itemValidator as VldBase<unknown, T>;
  }
  unwrap(): VldBase<unknown, T> {
    return this.__def.itemValidator as VldBase<unknown, T>;
  }
  get isSimple(): boolean {
    return this.__def.checks.length === 0;
  }

  parse(value: unknown): T[] {
    if (!Array.isArray(value)) {
      throw new VldError([
        createInvalidTypeIssue('array', getTypeName(value), this.__def.errorMessage),
      ]);
    }
    return this.parseKnownArray(value);
  }

  parseKnownArray(value: unknown[]): T[] {
    const def = this.__def;
    const checks = def.checks;
    // Zod 4.6.6+: an array over its upper size bound fails before any element is parsed.
    for (let i = 0; i < checks.length; i++) {
      const c = checks[i]!;
      if (c.kind === 'maxLength' && value.length > (c as VldArrayCheckMax).maxLength) {
        throw new VldError([
          applyIssueMessage(
            {
              code: 'too_big',
              path: [],
              origin: 'array',
              maximum: (c as VldArrayCheckMax).maxLength,
              inclusive: true,
              message:
                c.message || `Array must have at most ${(c as VldArrayCheckMax).maxLength} items`,
            },
            c.messageFn,
            value
          ),
        ]);
      }
      if (c.kind === 'exactLength' && value.length > (c as VldArrayCheckLength).exactLength) {
        throw new VldError([
          applyIssueMessage(
            {
              code: 'too_big',
              path: [],
              origin: 'array',
              maximum: (c as VldArrayCheckLength).exactLength,
              inclusive: true,
              exact: true,
              message:
                c.message ||
                `Array must have exactly ${(c as VldArrayCheckLength).exactLength} items`,
            },
            c.messageFn,
            value
          ),
        ]);
      }
    }

    const length = value.length;
    const result = new Array<T>(length);
    const simpleItemMode = def.simpleItemMode;
    const itemValidator = def.itemValidator;

    if (simpleItemMode !== undefined) {
      for (let i = 0; i < length; i++) {
        const item = value[i];
        switch (simpleItemMode) {
          case 'string':
            if (typeof item !== 'string') this.throwIssues(value, i);
            result[i] = item as T;
            break;
          case 'number':
            if (typeof item !== 'number' || !Number.isFinite(item)) this.throwIssues(value, i);
            result[i] = item as T;
            break;
          case 'boolean':
            if (typeof item !== 'boolean') this.throwIssues(value, i);
            result[i] = item as T;
            break;
        }
      }
    } else {
      for (let i = 0; i < length; i++) {
        try {
          result[i] = itemValidator.parse(value[i]) as T;
        } catch (error) {
          this.throwIssues(value, i, error);
        }
      }
    }
    const lower = this.lowerBoundIssues(value);
    if (lower !== null) throw new VldError(lower);
    return result;
  }

  /**
   * Every element issue from `startIndex` on, at its index (Zod), then the
   * lower-bound and unique issues. The element that already threw is reported
   * from that failure instead of being validated again.
   */
  private throwIssues(value: unknown[], startIndex: number, thrown?: unknown): never {
    const itemValidator = this.__def.itemValidator;
    const issues: VldIssue[] = [];
    for (let i = startIndex; i < value.length; i++) {
      const item =
        i === startIndex && thrown !== undefined
          ? failureOf(itemValidator, value[i], thrown)
          : itemValidator.safeParse(value[i]);
      if (!item.success) issues.push(...nestIssues(item.error, i, (message) => message));
    }
    const lower = this.lowerBoundIssues(value);
    if (lower !== null) issues.push(...lower);
    throw new VldError(issues);
  }

  /** Lower size bounds and unique(), which run after the elements (Zod), or null. */
  private lowerBoundIssues(value: unknown[]): VldIssue[] | null {
    const def = this.__def;
    const checks = def.checks;
    let issues: VldIssue[] | null = null;
    for (let i = 0; i < checks.length; i++) {
      const c = checks[i]!;
      if (c.kind === 'minLength' && value.length < (c as VldArrayCheckMin).minLength) {
        (issues ??= []).push(
          applyIssueMessage(
            {
              code: 'too_small',
              path: [],
              origin: 'array',
              minimum: (c as VldArrayCheckMin).minLength,
              inclusive: true,
              message:
                c.message || `Array must have at least ${(c as VldArrayCheckMin).minLength} items`,
            },
            c.messageFn,
            value
          )
        );
      }
      if (c.kind === 'exactLength' && value.length < (c as VldArrayCheckLength).exactLength) {
        (issues ??= []).push(
          applyIssueMessage(
            {
              code: 'too_small',
              path: [],
              origin: 'array',
              minimum: (c as VldArrayCheckLength).exactLength,
              inclusive: true,
              exact: true,
              message:
                c.message ||
                `Array must have exactly ${(c as VldArrayCheckLength).exactLength} items`,
            },
            c.messageFn,
            value
          )
        );
      }
      if (c.kind === 'unique' && def.hasUnique) {
        const seen = new Set<unknown>();
        for (let j = 0; j < value.length; j++) {
          // Structural key, as legacy VldArray.unique(): {a:1} twice is a duplicate.
          const item =
            typeof value[j] === 'object' && value[j] !== null
              ? VldArray.stableStringify(value[j])
              : value[j];
          if (seen.has(item)) {
            (issues ??= []).push(
              applyIssueMessage(
                { code: 'custom', path: [j], message: c.message || `Duplicate item at index ${j}` },
                c.messageFn,
                value
              )
            );
            break;
          }
          seen.add(item);
        }
      }
    }
    return issues;
  }

  safeParse(value: unknown): ParseResult<T[]> {
    try {
      return { success: true, data: this.parse(value) };
    } catch (e) {
      return { success: false, error: ensureVldError(e) };
    }
  }

  protected withDef(def: Partial<VldArrayDef> & { type: 'array' }): VldArrayV2<T> {
    const merged = { ...this.__def, ...def, type: 'array' as const };
    return new (this.constructor as any)(merged);
  }

  min(length: number, message?: ErrorParam): VldArrayV2<T> {
    return this.withDef({
      type: 'array',
      checks: [
        ...this.__def.checks,
        withMessageFn(new VldArrayCheckMin(length, optionalErrorMessage(message)), message),
      ],
    });
  }
  max(length: number, message?: ErrorParam): VldArrayV2<T> {
    return this.withDef({
      type: 'array',
      checks: [
        ...this.__def.checks,
        withMessageFn(new VldArrayCheckMax(length, optionalErrorMessage(message)), message),
      ],
    });
  }
  length(length: number, message?: ErrorParam): VldArrayV2<T> {
    return this.withDef({
      type: 'array',
      checks: [
        ...this.__def.checks,
        withMessageFn(new VldArrayCheckLength(length, optionalErrorMessage(message)), message),
      ],
    });
  }
  nonempty(message?: ErrorParam): VldArrayV2<T> {
    return this.withDef({
      type: 'array',
      checks: [
        ...this.__def.checks,
        withMessageFn(new VldArrayCheckMin(1, optionalErrorMessage(message)), message),
      ],
    });
  }
  unique(message?: ErrorParam): VldArrayV2<T> {
    return this.withDef({
      type: 'array',
      checks: [
        ...this.__def.checks,
        withMessageFn(new VldArrayCheckUnique(optionalErrorMessage(message)), message),
      ],
      hasUnique: true,
    });
  }
  between(min: number, max: number, message?: ErrorParam): VldArrayV2<T> {
    return this.withDef({
      type: 'array',
      checks: [
        ...this.__def.checks,
        withMessageFn(new VldArrayCheckMin(min, optionalErrorMessage(message)), message),
        withMessageFn(new VldArrayCheckMax(max, optionalErrorMessage(message)), message),
      ],
    });
  }
}
