import { VldBase, type ParseResult } from './base';
import { invalidTypeError } from '../errors-core';

/**
 * Validator that never succeeds
 */
export class VldNever extends VldBase<never, never> {
  /**
   * Create a new never validator
   */
  static create(): VldNever {
    return new VldNever();
  }

  /**
   * Parse never value (always fails)
   */
  parse(value: unknown): never {
    throw invalidTypeError('never', value);
  }

  safeParse(value: unknown): ParseResult<never> {
    return { success: false, error: invalidTypeError('never', value) };
  }
}
