/**
 * VldNan - Validates that a value is NaN (Not a Number)
 * Part of Zod 4 API parity implementation
 */

import { VldBase, VLD_VALIDATOR_TYPES } from './base';
import type { ParseResult } from './base';
import { VldError, createInvalidTypeIssue, getTypeName, invalidTypeMessage } from '../errors-core';
import { isEnglishMessages } from '../locales/runtime';

function createNanError(message: string, value: unknown): VldError {
  return new VldError([createInvalidTypeIssue('nan', getTypeName(value), message)]);
}

/**
 * NaN validator - validates that a value is NaN
 * Note: Uses Number.isNaN() which is more strict than global isNaN()
 */
export class VldNan extends VldBase<unknown, number> {
  private constructor() {
    super(VLD_VALIDATOR_TYPES.NAN);
  }

  static create(): VldNan {
    return new VldNan();
  }

  parse(value: unknown): number {
    if (typeof value !== 'number' || !Number.isNaN(value)) {
      throw new Error(
        isEnglishMessages()
          ? `Expected NaN, received ${typeof value === 'number' ? 'a valid number' : typeof value}`
          : invalidTypeMessage('nan', getTypeName(value))
      );
    }
    return value;
  }

  safeParse(value: unknown): ParseResult<number> {
    try {
      return { success: true, data: this.parse(value) };
    } catch (error) {
      return { success: false, error: createNanError((error as Error).message, value) };
    }
  }
}
