import { VldBase, type ParseResult, VLD_VALIDATOR_TYPES, ensureVldError } from './base';
import { getMessages } from '../locales/runtime';
import { VldError, createInvalidTypeIssue } from '../errors-core';
import { VldString } from './string';
import { VldBoolean } from './boolean';

/**
 * Configuration for string boolean validation
 */
export interface StringBoolOptions {
  /** Custom truthy values (default: ['true', '1', 'yes', 'on', 'y', 'enabled']) */
  truthy?: readonly string[];
  /** Custom falsy values (default: ['false', '0', 'no', 'off', 'n', 'disabled']) */
  falsy?: readonly string[];
  /** Whether matching should be case-sensitive (default: false) */
  caseSensitive?: boolean;
  /** Zod spelling of `caseSensitive` (default: 'insensitive') */
  case?: 'sensitive' | 'insensitive';
}

/**
 * Default truthy and falsy value sets
 */
const DEFAULT_TRUTHY = ['true', '1', 'yes', 'on', 'y', 'enabled'] as const;
const DEFAULT_FALSY = ['false', '0', 'no', 'off', 'n', 'disabled'] as const;

/**
 * Immutable string boolean validator for flexible boolean parsing
 * Supports string representations like "true", "yes", "on", "1", etc.
 */
export class VldStringBool extends VldBase<unknown, boolean> {
  private readonly truthyValues: readonly string[];
  private readonly falsyValues: readonly string[];
  private readonly normalizedTruthySet: ReadonlySet<string>;
  private readonly normalizedFalsySet: ReadonlySet<string>;
  private readonly validValuesText: string;
  private readonly inputSchema: VldString;
  private readonly outputSchema: VldBoolean;

  private constructor(private readonly options: StringBoolOptions) {
    super(VLD_VALIDATOR_TYPES.STRING_BOOL);
    // Zod's stringbool is a codec pipe from string to boolean.
    this.inputSchema = VldString.create();
    this.outputSchema = VldBoolean.create();
    this.truthyValues = options.truthy ?? DEFAULT_TRUTHY;
    this.falsyValues = options.falsy ?? DEFAULT_FALSY;
    const normalizedTruthy = this.normalizeValues(this.truthyValues);
    const normalizedFalsy = this.normalizeValues(this.falsyValues);
    this.normalizedTruthySet = new Set(normalizedTruthy);
    this.normalizedFalsySet = new Set(normalizedFalsy);
    this.validValuesText = [...normalizedTruthy, ...normalizedFalsy].join(', ');
  }

  /** Zod: the codec pipe's input side (a string schema). */
  get in(): VldString {
    return this.inputSchema;
  }

  /** Zod: the codec pipe's output side (a boolean schema). */
  get out(): VldBoolean {
    return this.outputSchema;
  }

  /**
   * Create a new string boolean validator
   */
  static create(options: StringBoolOptions = {}): VldStringBool {
    return new VldStringBool(
      options.case === undefined
        ? options
        : { ...options, caseSensitive: options.case === 'sensitive' }
    );
  }

  /**
   * Normalize a string value based on case sensitivity setting
   */
  private normalizeValue(value: string): string {
    return this.options.caseSensitive ? value : value.toLowerCase();
  }

  private normalizeValues(values: readonly string[]): readonly string[] {
    if (this.options.caseSensitive) {
      return values;
    }
    return values.map((value) => value.toLowerCase());
  }

  /**
   * Parse and validate a string boolean value
   */
  parse(value: unknown): boolean {
    // First, ensure we have a string
    if (typeof value !== 'string') {
      // Zod: stringbool accepts only the configured strings, never a boolean.
      throw new VldError([
        createInvalidTypeIssue(
          'string',
          typeof value,
          getMessages().stringExpected(typeof value, 'string')
        ),
      ]);
    }

    const normalized = this.normalizeValue(value);

    // Check if value is in truthy set
    if (this.normalizedTruthySet.has(normalized)) {
      return true;
    }

    // Check if value is in falsy set
    if (this.normalizedFalsySet.has(normalized)) {
      return false;
    }

    // Value is not recognized (Zod: invalid_value listing the accepted strings)
    throw new VldError([
      {
        code: 'invalid_value',
        path: [],
        values: [...this.normalizedTruthySet, ...this.normalizedFalsySet],
        message: getMessages().stringBoolExpected(this.validValuesText, value),
      },
    ]);
  }

  /**
   * Safely parse and validate a string boolean value
   */
  safeParse(value: unknown): ParseResult<boolean> {
    try {
      const result = this.parse(value);
      return { success: true, data: result };
    } catch (error) {
      return {
        success: false,
        error: ensureVldError(error),
      };
    }
  }

  /**
   * Create a new validator with custom truthy values
   */
  withTruthy(values: readonly string[]): VldStringBool {
    return new VldStringBool({
      ...this.options,
      truthy: values,
    });
  }

  /**
   * Create a new validator with custom falsy values
   */
  withFalsy(values: readonly string[]): VldStringBool {
    return new VldStringBool({
      ...this.options,
      falsy: values,
    });
  }

  /**
   * Create a new validator with case-sensitive matching
   */
  caseSensitive(): VldStringBool {
    return new VldStringBool({
      ...this.options,
      caseSensitive: true,
    });
  }

  /**
   * Create a new validator with case-insensitive matching (default)
   */
  caseInsensitive(): VldStringBool {
    return new VldStringBool({
      ...this.options,
      caseSensitive: false,
    });
  }
}
