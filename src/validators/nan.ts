/**
 * VldNan - Validates that a value is NaN (Not a Number)
 * Part of Zod 4 API parity implementation
 */

import { VldBase, VLD_VALIDATOR_TYPES } from './base';
import type { ParseResult } from './base';
import { invalidTypeError } from '../errors-core';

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
    if (typeof value === 'number' && Number.isNaN(value)) return value;
    throw invalidTypeError('nan', value);
  }

  safeParse(value: unknown): ParseResult<number> {
    if (typeof value === 'number' && Number.isNaN(value)) return { success: true, data: value };
    return { success: false, error: invalidTypeError('nan', value) };
  }
}
