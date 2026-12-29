/**
 * VldNull - Validates that a value is exactly null
 * Part of Zod 4 API parity implementation
 */

import { VldBase, VLD_VALIDATOR_TYPES } from './base';
import type { ParseResult } from './base';
import { invalidTypeError } from '../errors-core';

/**
 * Null validator - validates that a value is exactly null
 */
export class VldNull extends VldBase<unknown, null> {
  private constructor() {
    super(VLD_VALIDATOR_TYPES.NULL);
  }

  static create(): VldNull {
    return new VldNull();
  }

  get isSimple(): boolean {
    return true;
  }

  parse(value: unknown): null {
    if (value === null) return null;
    throw invalidTypeError('null', value);
  }

  safeParse(value: unknown): ParseResult<null> {
    if (value === null) return { success: true, data: null };
    return { success: false, error: invalidTypeError('null', value) };
  }
}
