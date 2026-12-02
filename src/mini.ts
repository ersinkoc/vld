/**
 * VLD Mini - Tree-Shakable Functional API
 *
 * This module provides a functional, tree-shakable alternative to the main `v` object.
 * Use this when bundle size is critical.
 *
 * @example
 * ```typescript
 * import { string, number, object, optional } from '@oxog/vld/mini';
 *
 * const schema = object({
 *   name: string().min(1),
 *   age: optional(number().int())
 * });
 * ```
 */

// ============================================
// Base Types & Classes
// ============================================

export {
  VldBase,
  type ParseResult,
  VldRefine,
  VldTransform,
  VldDefault,
  VldCatch,
  VldOptional,
  VldNullable,
  VldNullish,
  VldPipe,
  VldReadonly,
  VldBrand,
  VldPreprocess,
  type SuperRefineContext,
  VldSuperRefine,
} from './validators/base';

// ============================================
// Validator Classes (for advanced usage)
// ============================================

export { VldString } from './validators/string';
export { VldNumber } from './validators/number';
export { VldBoolean } from './validators/boolean';
export { VldDate } from './validators/date';
export { VldBigInt } from './validators/bigint';
export { VldSymbol } from './validators/symbol';
export { VldStringBool } from './validators/string-bool';
export { VldArray } from './validators/array';
export { VldObject } from './validators/object';
export { VldTuple } from './validators/tuple';
export { VldRecord } from './validators/record';
export { VldSet } from './validators/set';
export { VldMap } from './validators/map';
export { VldUnion } from './validators/union';
export { VldIntersection } from './validators/intersection';
export { VldLiteral } from './validators/literal';
export { VldEnum } from './validators/enum';
export { VldAny } from './validators/any';
export { VldUnknown } from './validators/unknown';
export { VldVoid } from './validators/void';
export { VldNever } from './validators/never';
export { VldNull } from './validators/null';
export { VldUndefined } from './validators/undefined';
export { VldNan } from './validators/nan';
export { VldLazy } from './validators/lazy';
export { VldDiscriminatedUnion } from './validators/discriminated-union';
export { VldXor } from './validators/xor';
export { VldJson } from './validators/json';

// ============================================
// Type Inference Helpers
// ============================================

import type { VldBase, TypeErrorParam } from './validators/base';

/** Infer the output type of a validator */
export type Infer<T extends VldBase<any, any>> = T extends VldBase<any, infer U> ? U : never;

/** Infer the input type of a validator */
export type Input<T extends VldBase<any, any>> = T extends VldBase<infer I, any> ? I : never;

/** Infer the output type of a validator (alias for Infer) */
export type Output<T extends VldBase<any, any>> = Infer<T>;

// ============================================
// Factory Functions (Tree-Shakable)
// ============================================

import { VldString } from './validators/string';
import { VldNumber } from './validators/number';
import { VldBoolean } from './validators/boolean';
import { VldDate } from './validators/date';
import { VldBigInt } from './validators/bigint';
import { VldSymbol } from './validators/symbol';
import { VldStringBool } from './validators/string-bool';
import { VldArray } from './validators/array';
import { VldObject } from './validators/object';
import { VldTuple } from './validators/tuple';
import { VldRecord } from './validators/record';
import { VldSet } from './validators/set';
import { VldMap } from './validators/map';
import { VldUnion } from './validators/union';
import { VldIntersection } from './validators/intersection';
import { VldLiteral } from './validators/literal';
import { VldEnum } from './validators/enum';
import { VldAny } from './validators/any';
import { VldUnknown } from './validators/unknown';
import { VldVoid } from './validators/void';
import { VldNever } from './validators/never';
import { VldNull } from './validators/null';
import { VldUndefined } from './validators/undefined';
import { VldNan } from './validators/nan';
import { VldLazy } from './validators/lazy';
import { VldDiscriminatedUnion } from './validators/discriminated-union';
import { VldXor } from './validators/xor';
import { VldJson } from './validators/json';
import {
  VldOptional,
  VldNullable,
  VldNullish,
  VldPreprocess,
  VldBase as VldBaseClass,
  schemaParams,
} from './validators/base';

// --- Primitive Validators ---

/** Create a string validator */
export const string = (params?: TypeErrorParam) => VldString.create(params);

/** Create a number validator */
export const number = (params?: TypeErrorParam) => VldNumber.create(params);

/** Create an integer validator */
export const int = (params?: TypeErrorParam) => VldNumber.create(schemaParams(params)).int(params);

/** Create an int32 validator (-2147483648 to 2147483647) */
export const int32 = (params?: TypeErrorParam) =>
  VldNumber.create(schemaParams(params))
    .int(params)
    .min(-2147483648, params)
    .max(2147483647, params);

/** Create a boolean validator */
export const boolean = (params?: TypeErrorParam) => VldBoolean.create(params);

/** Create a date validator */
export const date = (params?: TypeErrorParam) => VldDate.create(params);

/** Create a bigint validator */
export const bigint = (params?: TypeErrorParam) => VldBigInt.create(params);

/** Create a symbol validator */
export const symbol = () => VldSymbol.create();

/** Create a string-to-boolean validator */
export const stringbool = (options?: {
  truthy?: readonly string[];
  falsy?: readonly string[];
  caseSensitive?: boolean;
}) => VldStringBool.create(options);

// --- Complex Validators ---

/** Create an array validator */
export const array = <T>(item: VldBase<unknown, T>, params?: TypeErrorParam) =>
  VldArray.create(item, schemaParams(params));

/** Create an object validator */
export const object = <T extends Record<string, any>>(
  shape: { [K in keyof T]: VldBase<unknown, T[K]> },
  params?: TypeErrorParam
) => VldObject.create(shape, schemaParams(params));

/** Create a strict object validator (no extra keys allowed) */
export const strictObject = <T extends Record<string, any>>(
  shape: { [K in keyof T]: VldBase<unknown, T[K]> },
  params?: TypeErrorParam
) => VldObject.create(shape, schemaParams(params)).strict();

/** Create a loose object validator (extra keys passed through) */
export const looseObject = <T extends Record<string, any>>(
  shape: { [K in keyof T]: VldBase<unknown, T[K]> },
  params?: TypeErrorParam
) => VldObject.create(shape, schemaParams(params)).passthrough();

/** Create a tuple validator */
export const tuple = <T extends readonly VldBase<any, any>[]>(...args: T | [T, ...unknown[]]) => {
  // Zod: tuple(items, params) / tuple(items, rest, params); variadic items are kept.
  if (!Array.isArray(args[0])) return VldTuple.create(...(args as T));
  const created = VldTuple.create(...(args[0] as unknown as T));
  return args[1] instanceof VldBaseClass
    ? created.rest(args[1]).withSchemaError(schemaParams(args[2]))
    : created.withSchemaError(schemaParams(args[1]));
};

/** Create a record validator */
export const record = <T>(
  first: VldBase<unknown, any>,
  value?: VldBase<unknown, T>,
  params?: TypeErrorParam
) =>
  // Zod: record(key, value, params); a single schema is the value schema.
  value === undefined
    ? VldRecord.create(first as VldBase<unknown, T>)
    : VldRecord.create(value, first as VldBase<unknown, string>, schemaParams(params));

/** Create a partial record validator */
export const partialRecord = <T>(
  first: VldBase<unknown, any>,
  value?: VldBase<unknown, T>,
  params?: TypeErrorParam
) =>
  (value === undefined
    ? VldRecord.create(first as VldBase<unknown, T>)
    : VldRecord.create(value, first as VldBase<unknown, string>, schemaParams(params))
  ).partial();

/** Create a loose record validator */
export const looseRecord = <T>(value: VldBase<unknown, T>) => VldRecord.create(value).loose();

/** Create a set validator */
export const set = <T>(item: VldBase<unknown, T>) => VldSet.create(item);

/** Create a map validator */
export const map = <K, V>(key: VldBase<unknown, K>, value: VldBase<unknown, V>) =>
  VldMap.create(key, value);

// --- Union & Intersection ---

/** Create a union validator (value must match one of the validators) */
export const union = <T extends readonly VldBase<any, any>[]>(...args: unknown[]) =>
  // Zod: union(options, params); the variadic form has no params.
  Array.isArray(args[0])
    ? VldUnion.create(...(args[0] as unknown as T)).withSchemaError(schemaParams(args[1]))
    : VldUnion.create(...(args as unknown as T));

/** Create an intersection validator (value must match both validators) */
export const intersection = <A, B>(first: VldBase<unknown, A>, second: VldBase<unknown, B>) =>
  VldIntersection.create(first, second);

/** Create a discriminated union validator */
export const discriminatedUnion = <K extends string, T extends readonly VldBase<any, any>[]>(
  discriminator: K,
  ...args: unknown[]
) =>
  VldDiscriminatedUnion.create(
    discriminator,
    (Array.isArray(args[0]) ? args[0] : args) as unknown as T
  );

/** Create an XOR validator (value must match exactly one of the validators) */
export const xor = <T extends readonly VldBase<any, any>[]>(...args: unknown[]) =>
  VldXor.create((Array.isArray(args[0]) ? args[0] : args) as unknown as T);

// --- Literal & Enum ---

/** Create a literal validator */
export const literal = <T extends string | number | boolean | null | undefined>(
  value: T | readonly T[],
  params?: TypeErrorParam
) => VldLiteral.create(value, schemaParams(params));

/** Create an enum validator */
export const enumValidator = <T extends readonly [string, ...string[]]>(
  ...args: T | [T, unknown?]
) =>
  // Zod: enum(values, params); the variadic form has no params.
  Array.isArray(args[0])
    ? VldEnum.create(args[0] as unknown as T, schemaParams(args[1]))
    : VldEnum.create(args as unknown as T);

// --- Special Validators ---

/** Create a validator that accepts any value */
export const any = () => VldAny.create();

/** Create a validator that accepts unknown values */
export const unknown = () => VldUnknown.create();

/** Create a void validator */
export const voidValidator = () => VldVoid.create();

/** Create a never validator (always fails) */
export const never = () => VldNever.create();

/** Create a null validator */
export const nullValidator = () => VldNull.create();

/** Create an undefined validator */
export const undefinedValidator = () => VldUndefined.create();

/** Create a NaN validator */
export const nan = () => VldNan.create();

// --- Utility Validators ---

/** Create a lazy validator for recursive schemas */
export const lazy = <T>(schemaGetter: () => VldBase<unknown, T>) => VldLazy.create(schemaGetter);

/** Create a JSON validator */
export const json = <T = unknown>(schema?: VldBase<unknown, T>) => VldJson.create(schema);

// ============================================
// Utility Functions (Wrappers)
// ============================================

/** Make a validator optional (allows undefined) */
export const optional = <TInput, TOutput>(validator: VldBase<TInput, TOutput>) =>
  VldOptional.create(validator);

/** Make a validator nullable (allows null) */
export const nullable = <TInput, TOutput>(validator: VldBase<TInput, TOutput>) =>
  VldNullable.create(validator);

/** Make a validator nullish (allows null or undefined) */
export const nullish = <TInput, TOutput>(validator: VldBase<TInput, TOutput>) =>
  VldNullish.create(validator);

/** Preprocess input before validation */
export const preprocess = <TInput, TOutput>(
  preprocessor: (input: unknown) => unknown,
  schema: VldBase<TInput, TOutput>
) => VldPreprocess.create(preprocessor, schema);

// ============================================
// Coercion Validators
// ============================================

import { VldCoerceString } from './coercion/string';
import { VldCoerceNumber } from './coercion/number';
import { VldCoerceBoolean } from './coercion/boolean';
import { VldCoerceDate } from './coercion/date';
import { VldCoerceBigInt } from './coercion/bigint';

/** Coercion validators - convert values to target type before validation */
export const coerce = {
  /** Coerce to string */
  string: () => VldCoerceString.create(),
  /** Coerce to number */
  number: () => VldCoerceNumber.create(),
  /** Coerce to boolean */
  boolean: () => VldCoerceBoolean.create(),
  /** Coerce to date */
  date: () => VldCoerceDate.create(),
  /** Coerce to bigint */
  bigint: () => VldCoerceBigInt.create(),
};

// Zod Mini's additional functional exports are available alongside the
// original VLD Mini factories. Local exports above retain their VLD semantics.
export * from './v4-mini/index';
export * as z from './v4-mini/index';

// ============================================
// NEVER Constant (for transforms)
// ============================================

/** NEVER constant for use in transforms - Zod 4 API parity */
export const NEVER = VldNever.create();
