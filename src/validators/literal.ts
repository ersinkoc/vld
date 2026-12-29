import {
  VldBase,
  type ParseResult,
  VLD_VALIDATOR_TYPES,
  applyTypeError,
  type TypeErrorParam,
} from './base';
import { expectedValuesMessage, getMessages, isEnglishMessages } from '../locales/runtime';
import { VldError, type VldIssue } from '../errors-core';

function stringifyLiteral(value: unknown): string {
  const serialized = JSON.stringify(value, (_key, item) =>
    typeof item === 'bigint' ? item.toString() : item
  );
  return serialized === undefined ? String(value) : serialized;
}

/**
 * Immutable literal validator for exact value matching
 */
export type LiteralValue = string | number | bigint | boolean | null | undefined;

export class VldLiteral<T extends LiteralValue> extends VldBase<T, T> {
  /**
   * Private constructor to enforce immutability
   */
  private constructor(
    private readonly _values: readonly T[],
    private readonly errorMessage?: TypeErrorParam
  ) {
    super(VLD_VALIDATOR_TYPES.LITERAL);
  }

  /**
   * Get the literal value
   */
  get literal(): T {
    return this._values[0]!;
  }

  get value(): T {
    // Zod: `.value` is only meaningful for a single-value literal.
    if (this._values.length > 1) {
      throw new Error('This schema contains multiple valid literal values. Use `.values` instead.');
    }
    return this._values[0]!;
  }

  get values(): readonly T[] {
    return this._values;
  }

  get isSimple(): boolean {
    return this._values.length === 1;
  }

  private get expectedDisplay(): string {
    const expected = this._values.length === 1 ? this._values[0] : this._values;
    return stringifyLiteral(expected);
  }

  /**
   * Create a new literal validator
   */
  static create<T extends LiteralValue>(
    literal: T | readonly T[],
    params?: TypeErrorParam
  ): VldLiteral<T> {
    const values = Array.isArray(literal) ? literal : [literal];
    if (values.length === 0) {
      throw new Error('Cannot create literal schema with no valid values');
    }
    return new VldLiteral(values as readonly T[], params);
  }

  /**
   * Parse and validate a literal value
   */
  parse(value: unknown): T {
    if (!this._values.includes(value as T)) {
      throw this._createLiteralError(value);
    }
    return value as T;
  }

  private _createLiteralError(value: unknown): VldError {
    const issue: VldIssue = {
      code: 'invalid_value',
      path: [],
      values: [...this._values],
      message: isEnglishMessages()
        ? expectedValuesMessage(this._values)
        : getMessages().literalExpected(this.expectedDisplay, stringifyLiteral(value)),
    };
    // Schema-level error param (`v.literal(value, { error })`), per issue with the input.
    return new VldError([applyTypeError(issue, this.errorMessage || undefined, value)]);
  }

  /**
   * Safely parse and validate a literal value
   */
  safeParse(value: unknown): ParseResult<T> {
    if (this._values.includes(value as T)) {
      return { success: true, data: value as T };
    }
    return {
      success: false,
      error: this._createLiteralError(value),
    };
  }
}
