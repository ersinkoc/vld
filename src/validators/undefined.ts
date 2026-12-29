/**
 * VldUndefined - Validates that a value is exactly undefined
 * Part of Zod 4 API parity implementation
 */

import { VldBase, VLD_VALIDATOR_TYPES } from './base';
import type { ParseResult } from './base';
import { invalidTypeError } from '../errors-core';

/**
 * Undefined validator - validates that a value is exactly undefined
 */
export class VldUndefined extends VldBase<unknown, undefined> {
  private constructor() {
    super(VLD_VALIDATOR_TYPES.UNDEFINED);
  }

  static create(): VldUndefined {
    return new VldUndefined();
  }

  get isSimple(): boolean {
    return true;
  }

  parse(value: unknown): undefined {
    if (value === undefined) return undefined;
    throw invalidTypeError('undefined', value);
  }

  safeParse(value: unknown): ParseResult<undefined> {
    if (value === undefined) return { success: true, data: undefined };
    return { success: false, error: invalidTypeError('undefined', value) };
  }
}
