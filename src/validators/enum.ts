import {
  VldBase,
  type ParseResult,
  VLD_VALIDATOR_TYPES,
  applyTypeError,
  type TypeErrorParam,
} from './base';
import { expectedValuesMessage, getMessages, isEnglishMessages } from '../locales/runtime';
import { VldError, type VldIssue, stringifyForMessage } from '../errors-core';

/**
 * Immutable enum validator for string and number enum values
 */
type EnumValue = string | number;

export class VldEnum<T extends readonly [EnumValue, ...EnumValue[]]> extends VldBase<
  T[number],
  T[number]
> {
  private readonly _valueSet: ReadonlySet<EnumValue> | undefined;

  /**
   * Private constructor to enforce immutability
   */
  private constructor(
    private readonly _values: T,
    private readonly errorMessage?: TypeErrorParam
  ) {
    super(VLD_VALIDATOR_TYPES.ENUM);
    this._valueSet = _values.length > 6 ? new Set(_values) : undefined;
  }

  private createError(value: unknown): VldError {
    const values = [...new Set(this._values)];
    const issue: VldIssue = {
      code: 'invalid_value',
      path: [],
      values,
      message: isEnglishMessages()
        ? expectedValuesMessage(values)
        : getMessages().enumExpected([...this._values], stringifyForMessage(value)),
    };
    // Schema-level error param (`v.enum(values, { error })`), per issue with the input.
    return new VldError([applyTypeError(issue, this.errorMessage || undefined, value)]);
  }

  /**
   * Get the enum values
   */
  get values(): T {
    return this._values;
  }

  get options(): T {
    return this._values;
  }

  get enum(): { [K in T[number]]: K } {
    const res: any = {};
    for (const val of this._values) {
      res[val] = val;
    }
    return res;
  }

  /**
   * Create a new enum validator
   */
  static create<T extends readonly [EnumValue, ...EnumValue[]]>(
    values: T,
    params?: TypeErrorParam
  ): VldEnum<T> {
    return new VldEnum(values, params);
  }

  /**
   * Parse and validate an enum value
   */
  parse(value: unknown): T[number] {
    // BUG-002 FIX: Add type check before includes() to prevent type confusion
    if (typeof value !== 'string' && typeof value !== 'number') {
      throw this.createError(value);
    }

    const values = this._values;
    switch (values.length) {
      case 1:
        if (value === values[0]) return value;
        break;
      case 2:
        if (value === values[0] || value === values[1]) return value;
        break;
      case 3:
        if (value === values[0] || value === values[1] || value === values[2]) return value;
        break;
      case 4:
        if (
          value === values[0] ||
          value === values[1] ||
          value === values[2] ||
          value === values[3]
        ) {
          return value;
        }
        break;
      case 5:
        if (
          value === values[0] ||
          value === values[1] ||
          value === values[2] ||
          value === values[3] ||
          value === values[4]
        ) {
          return value;
        }
        break;
      case 6:
        if (
          value === values[0] ||
          value === values[1] ||
          value === values[2] ||
          value === values[3] ||
          value === values[4] ||
          value === values[5]
        ) {
          return value;
        }
        break;
      default:
        if (this._valueSet!.has(value)) return value;
        break;
    }

    throw this.createError(value);
  }

  /**
   * Safely parse and validate an enum value
   */
  safeParse(value: unknown): ParseResult<T[number]> {
    // BUG-002 FIX: Add type check before includes() to prevent type confusion
    if (typeof value !== 'string' && typeof value !== 'number') {
      return {
        success: false,
        error: this.createError(value),
      };
    }

    const values = this._values;
    switch (values.length) {
      case 1:
        if (value === values[0]) return { success: true, data: value };
        break;
      case 2:
        if (value === values[0] || value === values[1]) return { success: true, data: value };
        break;
      case 3:
        if (value === values[0] || value === values[1] || value === values[2])
          return { success: true, data: value };
        break;
      case 4:
        if (
          value === values[0] ||
          value === values[1] ||
          value === values[2] ||
          value === values[3]
        ) {
          return { success: true, data: value };
        }
        break;
      case 5:
        if (
          value === values[0] ||
          value === values[1] ||
          value === values[2] ||
          value === values[3] ||
          value === values[4]
        ) {
          return { success: true, data: value };
        }
        break;
      case 6:
        if (
          value === values[0] ||
          value === values[1] ||
          value === values[2] ||
          value === values[3] ||
          value === values[4] ||
          value === values[5]
        ) {
          return { success: true, data: value };
        }
        break;
      default:
        if (this._valueSet!.has(value)) return { success: true, data: value };
        break;
    }

    return {
      success: false,
      error: this.createError(value),
    };
  }

  /**
   * Exclude specific values from the enum
   * Creates a new enum validator without the specified values
   */
  exclude<const E extends readonly EnumValue[]>(values: E): VldEnum<any>;
  exclude<const E extends readonly EnumValue[]>(...values: E): VldEnum<any>;
  exclude(...args: any[]): any {
    const excludeList = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
    const filtered = this._values.filter((v) => !excludeList.includes(v));
    if (filtered.length === 0) {
      throw new Error('Cannot exclude all enum values');
    }
    return new VldEnum(filtered as any, this.errorMessage);
  }

  /**
   * Extract specific values from the enum
   * Creates a new enum validator with only the specified values
   */
  extract<const E extends readonly EnumValue[]>(values: E): VldEnum<any>;
  extract<const E extends readonly EnumValue[]>(...values: E): VldEnum<any>;
  extract(...args: any[]): any {
    const extractList = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
    const extracted = this._values.filter((v) => extractList.includes(v));
    if (extracted.length === 0) {
      throw new Error('Cannot extract non-existent enum values');
    }
    return new VldEnum(extracted as any, this.errorMessage);
  }
}
