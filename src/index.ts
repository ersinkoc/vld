/**
 * VLD - Fast, Type-Safe Validation Library
 * Zero dependencies, blazing fast performance
 *
 * This is the new modular implementation with:
 * - Immutable validators (no memory leaks)
 * - Secure deepMerge (no prototype pollution)
 * - TypeScript strict mode support
 * - Better performance through pooling and memoization
 * - Plugin system for extensibility
 * - Event system for validation lifecycle hooks
 * - Result pattern for functional error handling
 * - Colored console output for better debugging
 * - Debug logging system
 */

// Import base class
import {
  type VldCheck,
  VldBase,
  configureToJSONSchema,
  resolveErrorMessage,
  schemaParams,
  type ErrorParam,
  type TypeErrorParam,
  type ParseResult,
  type SchemaMetadata,
  type SuperRefineContext,
  discardAbandonedPromise,
} from './validators/base';
import type { Infer, Input, Output } from './validators';
import { globalRegistry, registry } from './registry';
import { rootCoreSurface } from './v4/core/root-surface';
import { type VldError, expandNestedIssues, type VldIssue } from './errors-core';

// Import validators
import { VldString } from './validators/string';
import { VldStringV2, VldCoerceStringV2 } from './validators/string-v2';
import { VldNumberV2, VldCoerceNumberV2 } from './validators/number-v2';
import { VldDateV2 } from './validators/date-v2';
import { VldBigIntV2 } from './validators/bigint-v2';
import { VldArrayV2 } from './validators/array-v2';
import { VldUnionV2 } from './validators/union-v2';
import {
  VldRefineV2,
  VldTransformV2,
  VldOptionalV2,
  VldNullableV2,
  VldNullishV2,
} from './validators/wrapper-v2';
import {
  VldLiteralV2,
  VldBooleanV2,
  VldEnumV2,
  VldRecordV2,
  VldAnyV2,
  VldUnknownV2,
  VldVoidV2,
  VldNeverV2,
  VldNullV2,
  VldUndefinedV2,
  VldSymbolV2,
  VldFunctionV2,
} from './validators/leaf-v2';
import { VldTupleV2, VldSetV2, VldMapV2, VldIntersectionV2 } from './validators/composite-v2';
import { VldNumber } from './validators/number';
import { VldBoolean } from './validators/boolean';
import { VldDate } from './validators/date';
import { VldStringBool } from './validators/string-bool';
import { VldArray } from './validators/array';
import { VldObject, type ShapeSchema, type ObjectSchema } from './validators/object';
import { VldUnion } from './validators/union';
import { VldLiteral, type LiteralValue } from './validators/literal';
import { VldBigInt } from './validators/bigint';
import { VldSymbol } from './validators/symbol';
import { VldTuple } from './validators/tuple';
import { VldRecord } from './validators/record';
import { VldSet } from './validators/set';
import { VldMap } from './validators/map';
import { VldEnum } from './validators/enum';
import { VldIntersection } from './validators/intersection';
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
  VldTemplateLiteral,
  templateLiteral as createTemplateLiteral,
} from './validators/template-literal';
import { VldCustom, VldInstance, custom as customFn } from './validators/custom';
import { VldFile, file as fileFn } from './validators/file';
import { VldFunction, functionValidator as functionFn } from './validators/function';
import {
  VldBrand,
  VldCatch,
  VldDefault,
  VldExactOptional,
  VldMeta,
  VldNullable,
  VldNullish,
  VldOptional,
  VldPipe,
  VldPrefault,
  VldPreprocess,
  VldReadonly,
  VldRefine,
  VldTransform,
} from './validators/base';
import { VldCodec } from './validators/codec';
import { VldBase64 } from './validators/base64';
import { VldHex } from './validators/hex';
import { VldUint8Array } from './validators/uint8array';
import { VldPromise, promise as vldPromise } from './validators/promise';
import { map as mapResult } from './compat/result';
import type { Result } from './compat/result';
import * as localeNamespace from './locales';

// Import coercion validators
import { VldCoerceString } from './coercion/string';
import { VldCoerceNumber } from './coercion/number';
import { VldCoerceBoolean } from './coercion/boolean';
import { VldCoerceDate } from './coercion/date';
import { VldCoerceBigInt } from './coercion/bigint';
import {
  VldError as VldErrorClass,
  flattenError as flattenErrorFn,
  prettifyError as prettifyErrorFn,
  treeifyError as treeifyErrorFn,
} from './errors';
import { fromJSONSchema as fromJSONSchemaFn } from './utils/from-json-schema';
import { toJSONSchema as toJSONSchemaFn } from './utils/to-json-schema';
import {
  compile as compileFn,
  validate as validateFn,
  validateAsync as validateAsyncFn,
  properties as propertiesFn,
  getDiscriminatedOption as getDiscriminatedOptionFn,
  memoizer as memoizerFn,
  toZod as toZodFn,
  withParser as withParserFn,
  COMPILE_INVALID,
  ZodCompileError as ZodCompileErrorClass,
  ZodCompileAsyncError as ZodCompileAsyncErrorClass,
  ZodCompileUnsupportedError as ZodCompileUnsupportedErrorClass,
} from './compile';

// Import string format validators
import * as stringFormats from './validators/string-formats';

// Late-bind the (cycle-free) serializer behind VldBase.prototype.toJSONSchema.
configureToJSONSchema(
  (schema, options) => toJSONSchemaFn(schema, options as never),
  (schema) => ({
    // Zod Mini calls these hooks directly, including when a consumer (e.g.
    // the MCP SDK) has its own copy of Zod and receives a VLD schema.
    run(
      payload: { value: unknown; issues: VldIssue[] },
      ctx: { async?: boolean; direction?: string }
    ) {
      const finish = (result: ParseResult<unknown>) => {
        if (result.success) payload.value = result.data;
        else for (const issue of result.error.issues) payload.issues.push({ ...issue });
        return payload;
      };
      if (ctx.direction === 'backward') {
        return ctx.async
          ? schema.safeEncodeAsync(payload.value).then(finish)
          : finish(schema.safeEncode(payload.value));
      }
      return ctx.async
        ? schema.safeParseAsync(payload.value).then(finish)
        : finish(schema.safeParse(payload.value));
    },
    processJSONSchema(
      ctx: { target: string; io: string; unrepresentable: unknown },
      json: Record<string, unknown>
    ) {
      const document = schema.toJSONSchema({
        target: ctx.target,
        io: ctx.io,
        unrepresentable: ctx.unrepresentable,
      }) as Record<string, unknown>;
      // The host serializer owns the document header.
      for (const [key, value] of Object.entries(document)) {
        if (key !== '$schema')
          Object.defineProperty(json, key, {
            value,
            enumerable: true,
            writable: true,
            configurable: true,
          });
      }
    },
  })
);

// Zod format factories take one params argument: a message string, or the
// format options merged with `message` / `error`.
type FormatParams<T extends object = object> =
  | string
  | (T & { message?: string; error?: ErrorParam; abort?: boolean });
const formatOptions = <T extends object>(params: FormatParams<T> | undefined): T | undefined =>
  typeof params === 'object' && params !== null ? params : undefined;

type NativeEnumLike = Record<string, string | number>;
type Constructor<T = unknown> = abstract new (...args: any[]) => T;
type RefinementMessage = string | { error?: string; message?: string };
type GlobalConfig = {
  customError?: unknown;
  errorMap?: unknown;
  locale?: unknown;
  [key: string]: unknown;
};
type SharedGlobalState = { config: GlobalConfig; errorMap?: unknown };

const GLOBAL_STATE_KEY = Symbol.for('@oxog/vld/global-state');
const globalStateHost = globalThis as unknown as Record<symbol, SharedGlobalState | undefined>;
const sharedGlobalState = (globalStateHost[GLOBAL_STATE_KEY] ??= { config: {} });

function configure(config?: GlobalConfig): GlobalConfig {
  if (config === undefined) {
    return { ...sharedGlobalState.config };
  }
  sharedGlobalState.config = { ...sharedGlobalState.config, ...config };
  if ('customError' in config) {
    sharedGlobalState.errorMap = config.customError;
  } else if ('errorMap' in config) {
    sharedGlobalState.errorMap = config.errorMap;
  }
  return { ...sharedGlobalState.config };
}

function setGlobalErrorMap(errorMap: unknown): void {
  sharedGlobalState.errorMap = errorMap;
  sharedGlobalState.config = { ...sharedGlobalState.config, errorMap };
}

function getGlobalErrorMap(): unknown {
  return sharedGlobalState.errorMap;
}

function enumValuesFromNativeEnum(
  enumObject: NativeEnumLike
): [string | number, ...(string | number)[]] {
  // TypeScript numeric enums add reverse mappings keyed by the number's
  // string form ("1", "-1", "0.5"); drop exactly those keys, like Zod.
  const numericValues = Object.values(enumObject).filter(
    (value): value is number => typeof value === 'number'
  );
  const values = Object.keys(enumObject)
    .filter((key) => !numericValues.includes(+key))
    .map((key) => enumObject[key])
    .filter(
      (value): value is string | number => typeof value === 'string' || typeof value === 'number'
    );

  const uniqueValues = Array.from(new Set(values));
  if (uniqueValues.length === 0) {
    throw new Error('nativeEnum requires at least one string or number value');
  }
  return uniqueValues as [string | number, ...(string | number)[]];
}

export interface FormattedError {
  _errors: string[];
  [key: string]: FormattedError | string[];
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function addFormattedIssue(root: FormattedError, path: PropertyKey[], message: string): void {
  let current: any = root;
  for (const segment of path) {
    // Zod uses the raw segment as the key: a symbol stays a symbol (hidden
    // from JSON.stringify), numbers become their string index naturally.
    const key = segment;
    const next = current[key];
    if (!next || Array.isArray(next)) {
      current[key] = { _errors: [] };
    }
    current = current[key];
  }
  current._errors.push(message);
}

function messageFromRefinementParam(param: RefinementMessage | undefined): string | undefined {
  return param === undefined ? undefined : resolveErrorMessage(param, 'Refinement check failed');
}

function cloneSchema<T extends VldBase<any, any>>(schema: T): T {
  return schema;
}

function createTransform<I = unknown, O = I>(
  transformer: (input: I, ctx?: SuperRefineContext) => O | Promise<O>
): VldBase<I, Awaited<O>> {
  return customFn<Awaited<O>>({
    parse: (value: unknown) => {
      const transformed = transformer(value as I, { addIssue: () => undefined, path: [] });
      if (
        transformed !== null &&
        typeof transformed === 'object' &&
        typeof (transformed as { then?: unknown }).then === 'function'
      ) {
        discardAbandonedPromise(transformed as PromiseLike<unknown>);
        throw new Error('Use parseAsync for async transforms');
      }
      return transformed as Awaited<O>;
    },
    parseAsync: async (value: unknown): Promise<Awaited<O>> => {
      const transformed = await Promise.resolve(
        transformer(value as I, { addIssue: () => undefined, path: [] })
      );
      return transformed;
    },
  }) as VldBase<I, Awaited<O>>;
}

/** Zod's z.check(fn): an opaque check object usable inside .check(...). */
function makeStandaloneCheck<T>(fn: VldCheck<T>): VldCheck<T> {
  return { _zod: { check: (fn as any)._zod?.check ?? fn } };
}

function createRefinement<T = unknown>(
  predicate: (value: T) => boolean | Promise<boolean>,
  message?: RefinementMessage
): VldBase<unknown, T> {
  return customFn<T>({
    parse: (value: unknown) => {
      const passed = predicate(value as T);
      if (
        passed !== null &&
        typeof passed === 'object' &&
        typeof (passed as { then?: unknown }).then === 'function'
      ) {
        discardAbandonedPromise(passed);
        throw new Error('Use parseAsync for async refinements');
      }
      if (!passed) {
        throw new Error(messageFromRefinementParam(message) || 'Refinement check failed');
      }
      return value as T;
    },
    parseAsync: async (value: unknown) => {
      if (!(await predicate(value as T))) {
        throw new Error(messageFromRefinementParam(message) || 'Refinement check failed');
      }
      return value as T;
    },
  });
}

function createSuperRefinement<T = unknown>(
  refinement: (value: T, ctx: SuperRefineContext) => void | Promise<void>
): VldBase<unknown, T> {
  return VldUnknown.create().superRefine(
    refinement as (value: unknown, ctx: SuperRefineContext) => void | Promise<void>
  ) as VldBase<unknown, T>;
}

function propertyCheck<K extends string, T>(
  property: K,
  schema: VldBase<unknown, T>,
  message?: RefinementMessage
): VldBase<unknown, { [P in K]: T }> {
  return customFn<{ [P in K]: T }>({
    parse: (value: unknown) => {
      if (typeof value !== 'object' || value === null || !(property in value)) {
        throw new Error(
          messageFromRefinementParam(message) || `Expected object with property "${property}"`
        );
      }
      const result = schema.safeParse((value as Record<string, unknown>)[property]);
      if (!result.success) {
        throw new Error(messageFromRefinementParam(message) || result.error.message);
      }
      return value as { [P in K]: T };
    },
  });
}

function getParsedType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (Number.isNaN(value)) return 'nan';
  return typeof value;
}

export const TimePrecision = {
  Any: null,
  Minute: -1,
  Second: 0,
  Millisecond: 3,
  Microsecond: 6,
} as const;

export const ZodFirstPartyTypeKind = {} as const;
export const $brand = Symbol.for('vld_brand');
export const $input = Symbol.for('VldInput');
export const $output = Symbol.for('VldOutput');

export const ZodIssueCode = {
  invalid_type: 'invalid_type',
  too_big: 'too_big',
  too_small: 'too_small',
  invalid_format: 'invalid_format',
  not_multiple_of: 'not_multiple_of',
  unrecognized_keys: 'unrecognized_keys',
  invalid_union: 'invalid_union',
  invalid_key: 'invalid_key',
  invalid_element: 'invalid_element',
  invalid_value: 'invalid_value',
  custom: 'custom',
} as const;

export const util = {
  getParsedType,
  propertyKeyTypes: new Set(['string', 'number', 'symbol']),
  primitiveTypes: new Set(['string', 'number', 'bigint', 'boolean', 'symbol', 'undefined', 'null']),
  assert: (condition: unknown, message = 'Assertion failed'): asserts condition => {
    if (!condition) {
      throw new Error(message);
    }
  },
  assertNever: (value: never): never => {
    throw new Error(`Unexpected value: ${String(value)}`);
  },
  joinValues: (values: readonly unknown[], separator = ' | '): string =>
    values.map((value) => JSON.stringify(value)).join(separator),
  jsonStringifyReplacer: (_key: string, value: unknown): unknown =>
    typeof value === 'bigint' ? value.toString() : value,
  nullish: (value: unknown): value is null | undefined => value === null || value === undefined,
  cached: <T>(getter: () => T): (() => T) => {
    let initialized = false;
    let value: T;
    return () => {
      if (!initialized) {
        value = getter();
        initialized = true;
      }
      return value;
    };
  },
} as const;

/**
 * Shared NEVER sentinel. Hoisted so no object literal embeds the
 * VldNever.create() call: a call inside a literal keeps the whole literal
 * (and everything it references) alive under statement-conservative
 * bundlers like esbuild.
 */
const NEVER_SENTINEL = VldNever.create();

/**
 * Zod's `z.core` surface on the root namespace.
 *
 * `root-core` is a plain object of getters, so nothing is resolved (or kept in
 * a consumer's bundle) unless a core name is actually read. It also carries
 * `util`, `regexes`, `locales`, `NEVER`, `TimePrecision` and the parse helpers,
 * so `core` needs no separate base object.
 */
export const core = rootCoreSurface;

// Re-export types
export type {
  ParseResult,
  StandardSchemaV1,
  StandardSchemaV1FailureResult,
  StandardSchemaV1Issue,
  StandardSchemaV1Options,
  StandardSchemaV1PathSegment,
  StandardSchemaV1Props,
  StandardSchemaV1Result,
  StandardSchemaV1SuccessResult,
  StandardTypedV1,
  StandardTypedV1Props,
  StandardTypedV1Types,
  ErrorParam,
  ErrorMap,
  ErrorMapIssue,
  TypeErrorParam,
} from './validators/base';
export type { Infer, Input, Output } from './validators';

// Re-export base classes for extension
export { VldBase } from './validators/base';
export type { VldCoerceNumber, VldCoerceBoolean, VldCoerceString, VldCoerceDate, VldCoerceBigInt };
export const ZodType = VldBase;
export type ZodType<Output = unknown, Input = unknown> = VldBase<Input, Output>;
export { VldIntersection } from './validators/intersection';
export { VldMeta, type SchemaMetadata } from './validators/base';
export {
  VldAny as ZodAny,
  VldArray as ZodArray,
  VldBigInt as ZodBigInt,
  VldBigInt as ZodBigIntFormat,
  VldBoolean as ZodBoolean,
  VldBrand as ZodBranded,
  VldCatch as ZodCatch,
  VldCodec as ZodCodec,
  VldCustom as ZodCustom,
  VldCustom as ZodSuccess,
  VldDate as ZodDate,
  VldDefault as ZodDefault,
  VldDiscriminatedUnion as ZodDiscriminatedUnion,
  VldEnum as ZodEnum,
  VldExactOptional as ZodExactOptional,
  VldFile as ZodFile,
  VldFunction as ZodFunction,
  VldIntersection as ZodIntersection,
  VldInstance as ZodInstanceOf,
  VldJson as ZodJSON,
  VldLazy as ZodLazy,
  VldLiteral as ZodLiteral,
  VldMap as ZodMap,
  VldMeta as ZodMeta,
  VldNan as ZodNaN,
  VldNever as ZodNever,
  VldNull as ZodNull,
  VldNullable as ZodNullable,
  VldNumber as ZodNumber,
  VldNumber as ZodNumberFormat,
  VldObject as ZodObject,
  VldOptional as ZodOptional,
  VldPipe as ZodPipe,
  VldPrefault as ZodPrefault,
  VldPreprocess as ZodPreprocess,
  VldPromise as ZodPromise,
  VldReadonly as ZodReadonly,
  VldRecord as ZodRecord,
  VldRefine as ZodNonOptional,
  VldSet as ZodSet,
  VldString as ZodString,
  VldSymbol as ZodSymbol,
  VldTemplateLiteral as ZodTemplateLiteral,
  VldTuple as ZodTuple,
  VldTransform as ZodTransform,
  VldUndefined as ZodUndefined,
  VldUnion as ZodUnion,
  VldUnknown as ZodUnknown,
  VldVoid as ZodVoid,
  VldXor as ZodXor,
};
export {
  VldStringFormat as ZodBase64,
  VldStringFormat as ZodBase64URL,
  VldStringFormat as ZodCIDRv4,
  VldStringFormat as ZodCIDRv6,
  VldStringFormat as ZodCUID,
  VldStringFormat as ZodCUID2,
  VldStringFormat as ZodCreditCard,
  VldStringFormat as ZodCustomStringFormat,
  VldStringFormat as ZodE164,
  VldStringFormat as ZodEmail,
  VldStringFormat as ZodEmoji,
  VldStringFormat as ZodGUID,
  VldStringFormat as ZodIBAN,
  VldStringFormat as ZodIPv4,
  VldStringFormat as ZodIPv6,
  VldStringFormat as ZodISODate,
  VldStringFormat as ZodISODateTime,
  VldStringFormat as ZodISODuration,
  VldStringFormat as ZodISOTime,
  VldStringFormat as ZodJWT,
  VldStringFormat as ZodKSUID,
  VldStringFormat as ZodMAC,
  VldStringFormat as ZodNanoID,
  VldStringFormat as ZodStringFormat,
  VldStringFormat as ZodULID,
  VldStringFormat as ZodURL,
  VldStringFormat as ZodUUID,
  VldStringFormat as ZodXID,
} from './validators/string-formats';
export { VldError as ZodError, VldError as ZodRealError } from './errors';
export { registry, globalRegistry, type SchemaRegistry } from './registry';

// Re-export locale functionality
export {
  setLocale,
  setLocaleAsync,
  registerLocale,
  getLocale,
  getMessages,
  isLocaleLoaded,
  getSupportedLocales,
  isLocaleSupported,
  type Locale,
} from './locales';

// Re-export error formatting utilities
export {
  VldError,
  type VldIssue,
  type VldErrorCode,
  type VldErrorTree,
  type VldFlattenedError,
  type VldErrorJSON,
  treeifyError,
  prettifyError,
  prettifyErrorColored,
  prettifyErrorPlain,
  flattenError,
  type PrettifyOptions,
} from './errors';

// Re-export codec utilities
export {
  base64ToUint8Array,
  uint8ArrayToBase64,
  uint8ArrayToBase64Url,
  hexToUint8Array,
  uint8ArrayToHex,
  stringToUint8Array,
  uint8ArrayToString,
} from './utils/codec-utils';

// Re-export codec types
export type { CodecTransform } from './validators/codec';

// Re-export predefined codecs
export {
  invertCodec,
  // String conversion codecs
  stringToNumber,
  stringToInt,
  stringToBigInt,
  numberToBigInt,
  stringToBoolean,

  // Date conversion codecs
  isoDatetimeToDate,
  epochSecondsToDate,
  epochMillisToDate,

  // JSON codec
  jsonCodec,

  // URL codecs
  stringToURL,
  stringToHttpURL,
  uriComponent,

  // Byte conversion codecs
  base64ToBytes,
  base64UrlToBytes,
  base64urlToBytes,
  hexToBytes,
  hexLowerToBytes,
  utf8ToBytes,
  bytesToUtf8,

  // Complex codecs
  base64Json,
  jwtPayload,
} from './codecs';

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };
type AnySchema = VldBase<any, any>;
type EnumValue = string | number;
function jsonFactory(): VldJson<JsonValue>;
function jsonFactory<T>(schema?: VldBase<unknown, T>): VldJson<T>;
function jsonFactory<T>(schema?: VldBase<unknown, T>): VldJson<T> {
  return VldJson.create(schema);
}

function objectFactory<const T extends Record<string, ShapeSchema> = Record<never, never>>(
  shape?: T,
  params?: TypeErrorParam
): ObjectSchema<T> {
  return VldObject.create((shape || {}) as any, schemaParams(params)) as unknown as ObjectSchema<T>;
}

function strictObjectFactory<const T extends Record<string, ShapeSchema>>(
  shape: T,
  params?: TypeErrorParam
): ObjectSchema<T> {
  return objectFactory(shape, params).strict();
}

function looseObjectFactory<const T extends Record<string, ShapeSchema>>(
  shape: T,
  params?: TypeErrorParam
): ObjectSchema<T> {
  return objectFactory(shape, params).passthrough();
}

function tupleFactory<const T extends readonly AnySchema[], TRest extends AnySchema>(
  items: T,
  rest: TRest,
  params?: unknown
): VldTuple<T, TRest>;
function tupleFactory<const T extends readonly AnySchema[]>(
  items: T,
  params?: string | Record<string, unknown>
): VldTuple<T>;
function tupleFactory<const T extends readonly AnySchema[]>(...items: T): VldTuple<T>;
function tupleFactory(...args: unknown[]): any {
  const items = Array.isArray(args[0])
    ? args[0]
    : args.filter((item): item is AnySchema => item instanceof VldBase);
  const tuple = VldTuple.create(...items);
  if (!Array.isArray(args[0])) return tuple;
  // Zod: tuple(items, params) / tuple(items, rest, params).
  return args[1] instanceof VldBase
    ? tuple.rest(args[1]).withSchemaError(schemaParams(args[2]))
    : tuple.withSchemaError(schemaParams(args[1]));
}

function unionFactory<const T extends readonly AnySchema[]>(
  options: T,
  params?: unknown
): VldUnion<T>;
function unionFactory<const T extends readonly AnySchema[]>(...options: T): VldUnion<T>;
function unionFactory(...args: unknown[]): VldUnion<readonly AnySchema[]> {
  if (!Array.isArray(args[0]))
    return VldUnion.create(...args.filter((item): item is AnySchema => item instanceof VldBase));
  // Zod: union(options, params).
  return VldUnion.create(...(args[0] as AnySchema[])).withSchemaError(schemaParams(args[1]));
}

function xorFactory<const T extends readonly AnySchema[]>(options: T, params?: unknown): VldXor<T>;
function xorFactory<const T extends readonly AnySchema[]>(...options: T): VldXor<T>;
function xorFactory(...args: unknown[]): VldXor<readonly AnySchema[]> {
  const options = Array.isArray(args[0])
    ? args[0]
    : args.filter((item): item is AnySchema => item instanceof VldBase);
  return VldXor.create(options);
}

function discriminatedUnionFactory<K extends string, const T extends readonly AnySchema[]>(
  discriminator: K,
  options: T,
  params?: unknown
): VldDiscriminatedUnion<K, T>;
function discriminatedUnionFactory<K extends string, const T extends readonly AnySchema[]>(
  discriminator: K,
  ...options: T
): VldDiscriminatedUnion<K, T>;
function discriminatedUnionFactory(
  discriminator: string,
  ...args: unknown[]
): VldDiscriminatedUnion<string, readonly AnySchema[]> {
  const options = Array.isArray(args[0])
    ? args[0]
    : args.filter((item): item is AnySchema => item instanceof VldBase);
  return VldDiscriminatedUnion.create(discriminator, options);
}

function recordFactory<V>(value: VldBase<unknown, V>): VldRecord<V>;
function recordFactory<K extends PropertyKey, V>(
  key: VldBase<unknown, K>,
  value: VldBase<unknown, V>,
  params?: unknown
): VldRecord<V, K>;
function recordFactory<K extends PropertyKey, V>(
  first: VldBase<unknown, K | V>,
  second?: VldBase<unknown, V>,
  params?: unknown
): any {
  return second === undefined
    ? VldRecord.create(first)
    : VldRecord.create(second, first as VldBase<unknown, K>, schemaParams(params));
}

function partialRecordFactory<V>(value: VldBase<unknown, V>): VldRecord<V | undefined>;
function partialRecordFactory<K extends PropertyKey, V>(
  key: VldBase<unknown, K>,
  value: VldBase<unknown, V>,
  params?: unknown
): VldRecord<V | undefined, K>;
function partialRecordFactory<K extends PropertyKey, V>(
  first: VldBase<unknown, K | V>,
  second?: VldBase<unknown, V>,
  params?: unknown
): VldRecord<V | undefined, K> | VldRecord<K | V | undefined> {
  return second === undefined
    ? VldRecord.create(first).partial()
    : VldRecord.create(second, first as VldBase<unknown, K>, schemaParams(params)).partial();
}

function looseRecordFactory<V>(value: VldBase<unknown, V>): VldBase<unknown, Record<string, V>>;
function looseRecordFactory<K extends PropertyKey, V>(
  key: VldBase<unknown, K>,
  value: VldBase<unknown, V>,
  params?: unknown
): VldBase<unknown, Record<K, V>>;
function looseRecordFactory<K extends PropertyKey, V>(
  first: VldBase<unknown, K | V>,
  second?: VldBase<unknown, V>
): VldBase<unknown, Record<K, V>> | VldBase<unknown, Record<string, K | V>> {
  return second === undefined
    ? VldRecord.create(first).loose()
    : VldRecord.create(second, first as VldBase<unknown, K>).loose();
}

function literalFactory<const T extends readonly LiteralValue[]>(
  values: T,
  params?: unknown
): VldLiteral<T[number]>;
function literalFactory<const T extends LiteralValue>(value: T, params?: unknown): VldLiteral<T>;
function literalFactory(
  value: LiteralValue | readonly LiteralValue[],
  params?: unknown
): VldLiteral<LiteralValue> {
  return VldLiteral.create(value, schemaParams(params));
}

function enumFactoryCompat<const T extends readonly [EnumValue, ...EnumValue[]]>(
  values: T,
  params?: unknown
): VldEnum<T>;
function enumFactoryCompat<const T extends readonly [EnumValue, ...EnumValue[]]>(
  ...values: T
): VldEnum<T>;
function enumFactoryCompat<T extends NativeEnumLike>(entries: T, params?: unknown): VldEnum<any>;
function enumFactoryCompat(...args: unknown[]): VldEnum<any> {
  const first = args[0];
  const values = Array.isArray(first)
    ? first
    : first !== null && typeof first === 'object'
      ? enumValuesFromNativeEnum(first as NativeEnumLike)
      : args.filter(
          (item): item is EnumValue => typeof item === 'string' || typeof item === 'number'
        );
  // Zod: enum(values, params) / enum(nativeEnum, params); the variadic form has none.
  const params = first !== null && typeof first === 'object' ? schemaParams(args[1]) : undefined;
  return VldEnum.create(values as [EnumValue, ...EnumValue[]], params);
}

// ============================================
// Schema Transformations (Zod 4 canary parity)
// ============================================

/**
 * Generic recursive schema walker mirroring Zod's `visit`-based transforms:
 * children are rebuilt first, then the caller's replace hook runs on the
 * rebuilt node. A memo cache preserves shared-schema identity and keeps
 * lazy (recursive) schemas finite by deferring their walk to getter time.
 */
function transformSchema(
  schema: AnySchema,
  replace: (schema: AnySchema) => AnySchema | undefined,
  cache: Map<AnySchema, AnySchema>
): AnySchema {
  const cached = cache.get(schema);
  if (cached) return cached;

  const walk = (child: AnySchema): AnySchema => transformSchema(child, replace, cache);

  if (schema instanceof VldLazy) {
    const source = schema as unknown as { unwrap: () => AnySchema };
    const deferred = VldLazy.create(() => transformSchema(source.unwrap(), replace, cache));
    cache.set(schema, deferred);
    return deferred;
  }

  const mapped = mapContainer(schema, walk);
  const result = replace(mapped) ?? mapped;
  cache.set(schema, result);
  return result;
}

/**
 * Rebuilds a container or wrapper node around transformed children. Returns
 * the original node when no child changed, so untouched subtrees keep their
 * identity. Leaves pass through unchanged.
 */
function mapContainer(node: AnySchema, walk: (child: AnySchema) => AnySchema): AnySchema {
  const s = node as any;

  if (node instanceof VldObject) {
    const shape = node.shape as Record<string, AnySchema>;
    const nextShape: Record<string, AnySchema> = {};
    let changed = false;
    for (const key of Object.keys(shape)) {
      nextShape[key] = walk(shape[key]!);
      changed ||= nextShape[key] !== shape[key];
    }
    let nextCatchall = s.config.catchall as AnySchema | undefined;
    if (nextCatchall) {
      const mappedCatchall = walk(nextCatchall);
      changed ||= mappedCatchall !== nextCatchall;
      nextCatchall = mappedCatchall;
    }
    return changed
      ? new (VldObject as any)({ ...s.config, shape: nextShape, catchall: nextCatchall })
      : node;
  }
  if (node instanceof VldArray) {
    const element = walk(s.element);
    // Keep the array's own config (size checks, messages, error param); only the element changes.
    return element === s.element
      ? node
      : new (VldArray as any)({ ...s.config, itemValidator: element });
  }
  if (node instanceof VldSet) {
    const item = walk(s.itemSchema);
    return item === s.itemSchema ? node : new (VldSet as any)(item, s.errorMessage, s._checks);
  }
  if (node instanceof VldMap) {
    const key = walk(s.keySchema);
    const value = walk(s.valueSchema);
    return key === s.keySchema && value === s.valueSchema
      ? node
      : new (VldMap as any)(key, value, s.errorMessage, s._checks);
  }
  if (node instanceof VldRecord) {
    const value = walk(s.valueSchema);
    const key = s.keySchema ? walk(s.keySchema) : undefined;
    const keyChanged = s.keySchema !== undefined && key !== s.keySchema;
    return value === s.valueSchema && !keyChanged
      ? node
      : VldRecord.create(value, key, s.errorMessage);
  }
  if (node instanceof VldTuple) {
    const items = (node.items as readonly AnySchema[]).map(walk);
    const itemsChanged = items.some((item, i) => item !== s.items[i]);
    const rest = s.restValidator == null ? undefined : walk(s.restValidator);
    const restChanged = s.restValidator != null && rest !== s.restValidator;
    return itemsChanged || restChanged ? new (VldTuple as any)(items, s.errorMessage, rest) : node;
  }
  if (node instanceof VldUnion) {
    const options = (s.validators as readonly AnySchema[]).map(walk);
    return options.some((option, i) => option !== s.validators[i])
      ? new (VldUnion as any)(options, s.errorMessage)
      : node;
  }
  if (node instanceof VldXor) {
    const options = (s._options as readonly AnySchema[]).map(walk);
    return options.some((option, i) => option !== s._options[i])
      ? new (VldXor as any)(options)
      : node;
  }
  if (node instanceof VldDiscriminatedUnion) {
    const options = (s._options as readonly AnySchema[]).map(walk);
    // A transformed option set can no longer be rebuilt as a discriminated
    // union (the discriminator may have stopped being a plain literal/enum),
    // so it degrades to a plain union, matching Zod's deepPartial behavior.
    return options.some((option, i) => option !== s._options[i])
      ? VldUnion.create(...options)
      : node;
  }
  if (node instanceof VldIntersection) {
    const first = walk(s.validatorA);
    const second = walk(s.validatorB);
    return first === s.validatorA && second === s.validatorB
      ? node
      : VldIntersection.create(first, second);
  }
  if (node instanceof VldPipe) {
    const first = walk(s.first);
    const second = walk(s.second);
    return first === s.first && second === s.second ? node : new VldPipe(first, second);
  }

  // Wrappers: rebuild around the transformed inner schema.
  if (node instanceof VldOptional) {
    const inner = walk(s.baseValidator);
    return inner === s.baseValidator ? node : VldOptional.create(inner);
  }
  if (node instanceof VldNullable) {
    const inner = walk(s.baseValidator);
    return inner === s.baseValidator ? node : VldNullable.create(inner);
  }
  if (node instanceof VldNullish) {
    const inner = walk(s.baseValidator);
    return inner === s.baseValidator ? node : VldNullish.create(inner);
  }
  if (node instanceof VldExactOptional) {
    const inner = walk(s.baseValidator);
    return inner === s.baseValidator ? node : VldExactOptional.create(inner);
  }
  if (node instanceof VldDefault) {
    const inner = walk(s.baseValidator);
    return inner === s.baseValidator ? node : new VldDefault(inner, s.defaultValue);
  }
  if (node instanceof VldPrefault) {
    const inner = walk(s.baseValidator);
    return inner === s.baseValidator ? node : new VldPrefault(inner, s.defaultValue);
  }
  if (node instanceof VldCatch) {
    const inner = walk(s.baseValidator);
    return inner === s.baseValidator ? node : new VldCatch(inner, s.fallbackValue);
  }
  if (node instanceof VldReadonly) {
    const inner = walk(s.baseValidator);
    return inner === s.baseValidator ? node : new VldReadonly(inner);
  }
  if (node instanceof VldBrand) {
    const inner = walk(s.baseValidator);
    return inner === s.baseValidator ? node : new VldBrand(inner);
  }
  if (node instanceof VldMeta) {
    const inner = walk(s.baseValidator);
    return inner === s.baseValidator ? node : new VldMeta(inner, s.metadata);
  }
  if (node instanceof VldRefine) {
    const inner = walk(s.baseValidator);
    return inner === s.baseValidator ? node : new VldRefine(inner, s.predicate, s.customMessage);
  }
  if (node instanceof VldTransform) {
    const inner = walk(s.baseValidator);
    return inner === s.baseValidator ? node : new VldTransform(inner, s.transformer);
  }
  if (node instanceof VldPreprocess) {
    const inner = walk(s._schema);
    return inner === s._schema ? node : new VldPreprocess(s._preprocessor, inner);
  }

  // Leaves (primitives, formats, literals, enums, custom) pass through unchanged.
  return node;
}

/** Returns a copy of the schema with every nested object's properties made optional. */
export function deepPartial<T extends AnySchema>(schema: T): T {
  return transformSchema(
    schema,
    (node) => (node instanceof VldObject ? (node.partial() as AnySchema) : undefined),
    new Map()
  ) as T;
}

/** Returns a copy of the schema with every pipe replaced by its input side. */
export function input<T extends AnySchema>(schema: T): T {
  return transformSchema(
    schema,
    (node) => (node instanceof VldPipe ? ((node as any).first as AnySchema) : undefined),
    new Map()
  ) as T;
}

/** Returns a copy of the schema with every pipe replaced by its output side. */
export function output<T extends AnySchema>(schema: T): T {
  return transformSchema(
    schema,
    (node) => (node instanceof VldPipe ? ((node as any).second as AnySchema) : undefined),
    new Map()
  ) as T;
}

/**
 * Main API object with factory methods for all validators
 */
// Hoisted members that both the v namespace and the root factory aliases
// reference. Reading them off the assembled v object at module scope would
// force bundlers to evaluate the whole namespace literal (the esbuild pin).
const vCatchFactory = <T>(validator: VldBase<unknown, T>, fallbackValue: T) =>
  validator.catch(fallbackValue);
const vMapFactory = <K, V>(key: VldBase<unknown, K>, value: VldBase<unknown, V>) =>
  VldMap.create(key, value);
const vInstanceofFactory = <T>(constructor: Constructor<T>, message?: RefinementMessage) =>
  new VldInstance<T>(constructor, messageFromRefinementParam(message));
const vDefaultFactory = <TInput, TOutput>(
  schema: VldBase<TInput, TOutput>,
  defaultValue: TOutput | (() => TOutput)
) => new VldDefault(schema, defaultValue);
type FunctionParamsArg = { input?: readonly AnySchema[]; output?: AnySchema };
function vFunctionFactory(): VldFunction;
function vFunctionFactory<const A extends readonly AnySchema[], R extends AnySchema>(params: {
  input: A;
  output: R;
}): VldFunction<A, R>;
function vFunctionFactory<const A extends readonly AnySchema[]>(params: {
  input: A;
}): VldFunction<A, undefined>;
function vFunctionFactory(params?: FunctionParamsArg): VldFunction<any, any> {
  return functionFn(params as any);
}
const vNeverFactory = () => VldNever.create();
const vNullFactory = () => VldNull.create();
const vUndefinedFactory = () => VldUndefined.create();
const vVoidFactory = () => VldVoid.create();

export const v = {
  // Primitive validators (legacy default for backwards compatibility)
  // V2 versions available as `v.stringV2()`, `v.numberV2()`, etc. - opt-in.
  // Zod factory params: a string or { error } / { message } sets the schema's own invalid_type message.
  string: (params?: TypeErrorParam) => VldString.create(params),
  stringLegacy: () => VldString.create(),
  stringV2: () => VldStringV2.create(),
  number: (params?: TypeErrorParam) => VldNumber.create(params),
  numberLegacy: () => VldNumber.create(),
  numberV2: () => VldNumberV2.create(),
  int: (params?: TypeErrorParam) => VldNumber.create(schemaParams(params)).int(params),
  int32: () => VldNumber.create().int().min(-2147483648).max(2147483647),
  uint32: () => VldNumber.create().uint32(),
  // Zod: int64 / uint64 are bigint schemas with 64-bit range checks.
  uint64: (message?: string) =>
    VldBigInt.create().min(0n, message).max(18446744073709551615n, message),
  int64: (message?: string) =>
    VldBigInt.create().min(-9223372036854775808n, message).max(9223372036854775807n, message),
  float32: () => VldNumber.create().float32(),
  float64: () => VldNumber.create().float64(),
  boolean: (params?: TypeErrorParam) => VldBoolean.create(params),
  booleanV2: () => VldBooleanV2.create(),
  date: (params?: TypeErrorParam) => VldDate.create(params),
  // The legacy alias keeps vld's pre-Zod-parity coercing behaviour.
  dateLegacy: () => VldCoerceDate.create(),
  dateV2: () => VldDateV2.create(),
  bigint: (params?: TypeErrorParam) => VldBigInt.create(params),
  bigintLegacy: () => VldBigInt.create(),
  bigintV2: () => VldBigIntV2.create(),
  symbol: () => VldSymbol.create(),
  stringbool: (options?: {
    truthy?: readonly string[];
    falsy?: readonly string[];
    caseSensitive?: boolean;
  }) => VldStringBool.create(options),

  // Complex validators
  array: <S extends AnySchema>(
    item: S,
    params?: TypeErrorParam
  ): VldArray<S['_output'], S['_input']> => VldArray.create(item, schemaParams(params)),
  arrayV2: <T>(item: VldBase<unknown, T>) => VldArrayV2.create(item),
  tuple: tupleFactory,
  tupleV2: <T extends readonly VldBase<any, any>[]>(...items: T) => VldTupleV2.create(...items),
  set: <T>(item: VldBase<unknown, T>) => VldSet.create(item),
  setV2: <T>(item: VldBase<unknown, T>) => VldSetV2.create(item),
  map: vMapFactory,
  mapV2: <K, V>(key: VldBase<unknown, K>, value: VldBase<unknown, V>) =>
    VldMapV2.create(key, value),
  record: recordFactory,
  recordV2: <T>(value: VldBase<unknown, T>) => VldRecordV2.create(value),
  object: objectFactory,
  strictObject: strictObjectFactory,
  looseObject: looseObjectFactory,
  partialRecord: partialRecordFactory,
  looseRecord: looseRecordFactory,

  // Union and intersection
  union: unionFactory,
  unionV2: <T extends readonly VldBase<any, any>[]>(...validators: T) =>
    VldUnionV2.create(...validators),
  intersection: <A, B>(first: VldBase<unknown, A>, second: VldBase<unknown, B>) =>
    VldIntersection.create(first, second),
  intersectionV2: <A, B>(left: VldBase<any, A>, right: VldBase<any, B>) =>
    VldIntersectionV2.create(left, right),
  discriminatedUnion: discriminatedUnionFactory,
  xor: xorFactory,
  keyof: <T extends Record<string, any>>(schema: VldObject<T>) => schema.keyof(),
  deepPartial,
  input,
  output,

  // Literal and enum
  literal: literalFactory,
  literalV2: <T extends string | number | boolean | null | undefined>(value: T) =>
    VldLiteralV2.create(value),
  enum: enumFactoryCompat,
  enumV2: <T extends readonly (string | number)[]>(values: T) => VldEnumV2.create(values),
  nativeEnum: <T extends NativeEnumLike>(enumObject: T) =>
    VldEnum.create(enumValuesFromNativeEnum(enumObject) as any),

  // Special validators
  any: () => VldAny.create(),
  unknown: () => VldUnknown.create(),
  void: vVoidFactory,
  never: vNeverFactory,
  null: vNullFactory,
  undefined: vUndefinedFactory,
  nan: () => VldNan.create(),

  // NEVER constant - Zod 4 API parity for use in transforms
  NEVER: NEVER_SENTINEL,
  TimePrecision,
  ZodIssueCode,
  ZodFirstPartyTypeKind,

  // Utility validators
  optional: <T>(validator: VldBase<unknown, T>) => VldOptional.create(validator),
  optionalV2: <T>(validator: VldBase<unknown, T>) => VldOptionalV2.create(validator),
  nullable: <T>(validator: VldBase<unknown, T>) => VldNullable.create(validator),
  nullableV2: <T>(validator: VldBase<unknown, T>) => VldNullableV2.create(validator),
  nullish: <T>(validator: VldBase<unknown, T>) => VldNullish.create(validator),
  nullishV2: <T>(validator: VldBase<unknown, T>) => VldNullishV2.create(validator),
  exactOptional: <T>(validator: VldBase<unknown, T>) => VldExactOptional.create(validator),
  nonoptional: <T>(validator: VldBase<unknown, T | undefined>, message?: RefinementMessage) =>
    validator.nonoptional(messageFromRefinementParam(message)) as unknown as VldBase<
      unknown,
      Exclude<T, undefined>
    >,
  catch: vCatchFactory,
  prefault: <TInput, TOutput>(
    validator: VldBase<TInput, TOutput>,
    defaultValue: TInput | (() => TInput)
  ) => validator.prefault(defaultValue),
  readonly: <T>(validator: VldBase<unknown, T>) => validator.readonly(),
  pipe: <TInput, TIntermediate, TOutput>(
    first: VldBase<TInput, TIntermediate>,
    second: VldBase<any, TOutput>
  ) => first.pipe(second),
  // Zod 4.5 alias
  pipeline: <TInput, TIntermediate, TOutput>(
    first: VldBase<TInput, TIntermediate>,
    second: VldBase<any, TOutput>
  ) => first.pipe(second),
  clone: <T extends VldBase<any, any>>(schema: T) => cloneSchema(schema),
  describe: <TInput, TOutput>(
    schemaOrDescription: VldBase<TInput, TOutput> | string,
    description?: string
  ) =>
    schemaOrDescription instanceof VldBase
      ? schemaOrDescription.describe(description || '')
      : VldUnknown.create().describe(schemaOrDescription),
  meta: <TInput, TOutput>(
    schemaOrMetadata: VldBase<TInput, TOutput> | Partial<SchemaMetadata>,
    metadata?: Partial<SchemaMetadata>
  ) =>
    schemaOrMetadata instanceof VldBase
      ? schemaOrMetadata.meta(metadata || {})
      : VldUnknown.create().meta(schemaOrMetadata),
  transform: <TInput = unknown, TOutput = TInput>(
    schemaOrTransformer:
      | VldBase<unknown, TInput>
      | ((value: TInput, ctx?: SuperRefineContext) => TOutput | Promise<TOutput>),
    transformer?: (value: TInput) => TOutput | Promise<TOutput>
  ) =>
    schemaOrTransformer instanceof VldBase
      ? schemaOrTransformer.transform(
          transformer || ((value: TInput) => value as unknown as TOutput)
        )
      : createTransform(schemaOrTransformer),
  transformV2: <TInput, TBase>(
    inner: VldBase<TInput, TBase>,
    transformer: (value: TBase) => TBase | Promise<TBase>
  ) => VldTransformV2.create(inner, transformer),
  overwrite: <T>(transformer: (value: T) => T) => createTransform(transformer),
  refine: <T = unknown>(
    schemaOrPredicate: VldBase<unknown, T> | ((value: T) => boolean | Promise<boolean>),
    predicateOrMessage?: ((value: T) => boolean | Promise<boolean>) | RefinementMessage,
    message?: RefinementMessage
  ) =>
    schemaOrPredicate instanceof VldBase
      ? schemaOrPredicate.refine(
          predicateOrMessage as (value: T) => boolean | Promise<boolean>,
          messageFromRefinementParam(message)
        )
      : createRefinement(schemaOrPredicate, predicateOrMessage as RefinementMessage | undefined),
  refineV2: <TInput, TBase>(
    inner: VldBase<TInput, TBase>,
    predicate: (value: TBase) => boolean | Promise<boolean>,
    message?: string
  ) => VldRefineV2.create(inner, predicate, message),
  check: <T = unknown>(
    schemaOrPredicate: VldBase<unknown, T> | VldCheck<T>,
    predicateOrMessage?: VldCheck<T> | RefinementMessage,
    message?: RefinementMessage
  ) =>
    schemaOrPredicate instanceof VldBase
      ? schemaOrPredicate.check(
          ...([predicateOrMessage, messageFromRefinementParam(message)].filter(
            (c) => c !== undefined
          ) as any[])
        )
      : // Zod: a standalone z.check(fn) returns an opaque check for .check(...).
        makeStandaloneCheck(schemaOrPredicate as VldCheck<unknown>),
  superRefine: <T = unknown>(
    schemaOrRefinement:
      | VldBase<unknown, T>
      | ((value: T, ctx: SuperRefineContext) => void | Promise<void>),
    refinement?: (value: T, ctx: SuperRefineContext) => void | Promise<void>
  ) =>
    schemaOrRefinement instanceof VldBase
      ? schemaOrRefinement.superRefine(refinement || (() => undefined))
      : createSuperRefinement(schemaOrRefinement),
  property: propertyCheck,
  instanceof: <T>(constructor: Constructor<T>, message?: RefinementMessage) =>
    new VldInstance<T>(constructor, messageFromRefinementParam(message)),
  config: configure,
  setErrorMap: setGlobalErrorMap,
  getErrorMap: getGlobalErrorMap,
  core,
  util,
  locales: localeNamespace,

  // Recursive schemas
  lazy: <T>(schemaGetter: () => VldBase<unknown, T>) => VldLazy.create(schemaGetter),

  // JSON validator
  json: jsonFactory,

  // Custom validator for type-safe user-defined schemas
  custom: customFn,

  // File validator for file uploads
  file: () => fileFn(),

  // Function validator for function validation
  function: vFunctionFactory,

  // ----- v3.0: V2 mode flag (deprecated) -----
  /**
   * @deprecated Informational only: no factory reads it. `v.string()` and the
   * other `v.*` factories always return the V1 classes. Import `vV2` (or call
   * `v.stringV2()`, `v.numberV2()`, ...) for the V2 classes.
   */
  useV2: false as boolean,
  /**
   * @deprecated Sets `v.useV2` and nothing else - it does NOT swap the `v.*`
   * factories to the V2 classes. A global switch would change the classes,
   * error messages and types every other module sharing `v` gets, so it is not
   * implemented. Import `vV2` instead: `import { vV2 as v } from '@oxog/vld'`.
   */
  setV2Mode: (enabled: boolean) => {
    (v as any).useV2 = enabled;
  },

  // Preprocessing
  preprocess: <TInput, TOutput>(
    preprocessor: (input: unknown, ctx: SuperRefineContext) => unknown,
    schema: VldBase<TInput, TOutput>
  ) => VldPreprocess.create(preprocessor, schema),

  // Coercion API (legacy default, V2 opt-in)
  coerce: {
    string: () => VldCoerceString.create(),
    stringLegacy: () => VldCoerceString.create(),
    number: () => VldCoerceNumber.create(),
    numberLegacy: () => VldCoerceNumber.create(),
    boolean: () => VldCoerceBoolean.create(),
    date: () => VldCoerceDate.create(),
    bigint: () => VldCoerceBigInt.create(),
    stringV2: () => VldCoerceStringV2.create(),
    numberV2: () => VldCoerceNumberV2.create(),
  },

  // String format validators (Zod 4 parity)
  email: (options?: FormatParams<{ pattern?: RegExp }>) =>
    stringFormats.email(formatOptions(options))._withMessage(options),
  url: (options?: FormatParams<stringFormats.URLFormatOptions>) =>
    stringFormats.url(formatOptions(options))._withMessage(options),
  uuid: (options?: FormatParams<{ version?: stringFormats.UUIDVersion }>) =>
    stringFormats.uuid(formatOptions(options))._withMessage(options),
  uuidv4: (params?: FormatParams) => stringFormats.uuidv4()._withMessage(params),
  uuidv6: (params?: FormatParams) => stringFormats.uuidv6()._withMessage(params),
  uuidv7: (params?: FormatParams) => stringFormats.uuidv7()._withMessage(params),
  hostname: (params?: FormatParams) => stringFormats.hostname()._withMessage(params),
  emoji: (params?: FormatParams) => stringFormats.emoji()._withMessage(params),
  base64: (params?: FormatParams) => stringFormats.base64()._withMessage(params),
  base64url: (params?: FormatParams) => stringFormats.base64url()._withMessage(params),
  hex: (params?: FormatParams) => stringFormats.hex()._withMessage(params),
  jwt: (options?: FormatParams<{ alg?: string }>) =>
    stringFormats.jwt(formatOptions(options))._withMessage(options),
  nanoid: (params?: FormatParams) => stringFormats.nanoid()._withMessage(params),
  cuid: (params?: FormatParams) => stringFormats.cuid()._withMessage(params),
  cuid2: (params?: FormatParams) => stringFormats.cuid2()._withMessage(params),
  ulid: (params?: FormatParams) => stringFormats.ulid()._withMessage(params),
  ipv4: (params?: FormatParams) => stringFormats.ipv4()._withMessage(params),
  ipv6: (params?: FormatParams) => stringFormats.ipv6()._withMessage(params),
  mac: (options?: FormatParams<{ delimiter?: string }>) =>
    stringFormats.mac(formatOptions(options))._withMessage(options),
  cidrv4: (params?: FormatParams) => stringFormats.cidrv4()._withMessage(params),
  cidrv6: (params?: FormatParams) => stringFormats.cidrv6()._withMessage(params),
  creditCard: (params?: FormatParams) => stringFormats.creditCard()._withMessage(params),
  iban: (params?: FormatParams) => stringFormats.iban()._withMessage(params),
  currencyCode: (params?: FormatParams) => stringFormats.currencyCode()._withMessage(params),
  e164: (params?: FormatParams) => stringFormats.e164()._withMessage(params),
  hash: (algorithm: 'md5' | 'sha1' | 'sha256' | 'sha384' | 'sha512') =>
    stringFormats.hash(algorithm),
  iso: {
    ZodISODate: stringFormats.VldStringFormat,
    ZodISODateTime: stringFormats.VldStringFormat,
    ZodISODuration: stringFormats.VldStringFormat,
    ZodISOTime: stringFormats.VldStringFormat,
    date: (params?: FormatParams) => stringFormats.iso.date()._withMessage(params),
    time: (options?: FormatParams<stringFormats.ISOTimeOptions>) =>
      stringFormats.iso.time(formatOptions(options))._withMessage(options),
    datetime: (options?: FormatParams<stringFormats.ISODateTimeOptions>) =>
      stringFormats.iso.datetime(formatOptions(options))._withMessage(options),
    dateTime: (options?: FormatParams<stringFormats.ISODateTimeOptions>) =>
      stringFormats.iso.dateTime(formatOptions(options))._withMessage(options),
    duration: (params?: FormatParams) => stringFormats.iso.duration()._withMessage(params),
  },
  stringFormat: (name: string, validator: ((val: string) => boolean) | RegExp) =>
    stringFormats.stringFormat(name, validator),
  minLength: (value: number, message?: ErrorParam) => VldString.create().min(value, message),
  maxLength: (value: number, message?: ErrorParam) => VldString.create().max(value, message),
  length: (value: number, message?: ErrorParam) => VldString.create().length(value, message),
  regex: (pattern: RegExp, message?: ErrorParam) => VldString.create().regex(pattern, message),
  startsWith: (value: string, message?: ErrorParam) =>
    VldString.create().startsWith(value, message),
  endsWith: (value: string, message?: ErrorParam) => VldString.create().endsWith(value, message),
  includes: (value: string, message?: ErrorParam) => VldString.create().includes(value, message),
  trim: () => VldString.create().trim(),
  toLowerCase: () => VldString.create().toLowerCase(),
  lowercase: () => VldString.create().toLowerCase(),
  toUpperCase: () => VldString.create().toUpperCase(),
  uppercase: () => VldString.create().toUpperCase(),
  gt: (value: number, message?: ErrorParam) => VldNumber.create().gt(value, message),
  gte: (value: number, message?: ErrorParam) => VldNumber.create().gte(value, message),
  lt: (value: number, message?: ErrorParam) => VldNumber.create().lt(value, message),
  lte: (value: number, message?: ErrorParam) => VldNumber.create().lte(value, message),
  positive: (message?: ErrorParam) => VldNumber.create().positive(message),
  negative: (message?: ErrorParam) => VldNumber.create().negative(message),
  nonnegative: (message?: ErrorParam) => VldNumber.create().nonnegative(message),
  nonpositive: (message?: ErrorParam) => VldNumber.create().nonpositive(message),
  multipleOf: (value: number, message?: ErrorParam) =>
    VldNumber.create().multipleOf(value, message),
  minSize: (value: number, message?: ErrorParam) => VldString.create().min(value, message),
  maxSize: (value: number, message?: ErrorParam) => VldString.create().max(value, message),
  size: (value: number, message?: ErrorParam) => VldString.create().length(value, message),
  normalize: (form?: 'NFC' | 'NFD' | 'NFKC' | 'NFKD' | (string & {})) =>
    VldString.create().transform((value) => value.normalize(form)),
  slugify: () =>
    VldString.create().transform((value) =>
      value
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
    ),
  mime: (types: string | string[], message?: string) => VldFile.create().mime(types, message),

  // Zod v4 parity string formats
  xid: (params?: FormatParams) => stringFormats.xid()._withMessage(params),
  guid: (params?: FormatParams) => stringFormats.guid()._withMessage(params),
  httpUrl: (params?: FormatParams) => stringFormats.httpUrl()._withMessage(params),
  ksuid: (params?: FormatParams) => stringFormats.ksuid()._withMessage(params),
  regexes: stringFormats.regexes,

  // Zod 4.5 AOT compilation (compile/validate/properties/getDiscriminatedOption/memoizer/toZod)
  compile: <T extends VldBase<any, any>>(schema: T, options?: { JITless?: boolean }) =>
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- the cast is the declared public return type
    compileFn(schema, options) as T,
  // Zod 4.6 parser installation for CSP environments without `new Function`
  withParser: <T extends VldBase<any, any>>(schema: T, parser: (input: unknown) => unknown) =>
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- the cast is the declared public return type
    withParserFn(schema, parser) as T,
  INVALID: COMPILE_INVALID,
  validate: validateFn,
  validateAsync: validateAsyncFn,
  properties: propertiesFn,
  getDiscriminatedOption: getDiscriminatedOptionFn,
  memoizer: memoizerFn,
  toZod: toZodFn,

  // Template literal validator
  templateLiteral: (...components: Parameters<typeof createTemplateLiteral>) =>
    createTemplateLiteral(...components),

  // Codec validators (binary data validators)
  base64Bytes: () => VldBase64.create(),
  hexBytes: () => VldHex.create(),
  uint8Array: () => VldUint8Array.create(),

  // Codec factory
  codec: <TInput, TOutput>(
    inputValidator: VldBase<unknown, TInput>,
    outputValidator: VldBase<unknown, TOutput>,
    transform: {
      decode: (value: TInput) => TOutput | Promise<TOutput>;
      encode: (value: TOutput) => TInput | Promise<TInput>;
    }
  ) => VldCodec.create(inputValidator, outputValidator, transform),
  invertCodec: <TInput, TOutput>(codec: VldCodec<TInput, TOutput>) => codec.invert(),

  // Promise validator (Zod v4 parity)
  promise: <T>(inner: VldBase<unknown, T>) => vldPromise(inner),

  // Root parse helpers (Zod v4 parity)
  parse: <T>(schema: VldBase<unknown, T>, value: unknown): T => schema.parse(value),
  safeParse: <T>(schema: VldBase<unknown, T>, value: unknown): ParseResult<T> =>
    schema.safeParse(value),
  parseAsync: <T>(schema: VldBase<unknown, T>, value: unknown): Promise<T> =>
    schema.parseAsync(value),
  safeParseAsync: <T>(schema: VldBase<unknown, T>, value: unknown): Promise<ParseResult<T>> =>
    schema.safeParseAsync(value),
  decode: <T>(schema: VldBase<unknown, T>, value: unknown): T => schema.parse(value),
  safeDecode: <T>(schema: VldBase<unknown, T>, value: unknown): ParseResult<T> =>
    schema.safeParse(value),
  decodeAsync: <T>(schema: VldBase<unknown, T>, value: unknown): Promise<T> =>
    schema.parseAsync(value),
  safeDecodeAsync: <T>(schema: VldBase<unknown, T>, value: unknown): Promise<ParseResult<T>> =>
    schema.safeParseAsync(value),
  encode: <TInput, TOutput>(schema: VldBase<TInput, TOutput>, value: TOutput): TInput =>
    schema.encode(value),
  safeEncode: <TInput, TOutput>(
    schema: VldBase<TInput, TOutput>,
    value: TOutput
  ): ParseResult<TInput> => schema.safeEncode(value),
  encodeAsync: <TInput, TOutput>(
    schema: VldBase<TInput, TOutput>,
    value: TOutput
  ): Promise<TInput> => schema.encodeAsync(value),
  safeEncodeAsync: <TInput, TOutput>(
    schema: VldBase<TInput, TOutput>,
    value: TOutput
  ): Promise<ParseResult<TInput>> => schema.safeEncodeAsync(value),
  formatError: (error: Error): FormattedError => {
    const formatted: FormattedError = { _errors: [] };
    if (error instanceof VldErrorClass) {
      for (const issue of expandNestedIssues(error.issues)) {
        addFormattedIssue(formatted, issue.path, issue.message);
      }
      return formatted;
    }
    formatted._errors.push(toErrorMessage(error));
    return formatted;
  },
  treeifyError: treeifyErrorFn,
  prettifyError: prettifyErrorFn,
  flattenError: flattenErrorFn,
  toJSONSchema: toJSONSchemaFn,
  fromJSONSchema: fromJSONSchemaFn,
  globalRegistry,
  registry,
  _default: vDefaultFactory,
  success: <TOutput = unknown>(_val?: TOutput) =>
    customFn<TOutput>({ parse: (val: any) => val as TOutput }),
  // Zod core signature: _function(Class?, params?) - params carries input/output.
  _function: (...args: unknown[]) => functionFn((args.length > 1 ? args[1] : args[0]) as any),
  ZodType: VldBase,
  ZodTypeAny: VldBase,
  ZodTypeDef: Object,
  ZodError: VldErrorClass,
  ZodRealError: VldErrorClass,
  ZodCompileError: ZodCompileErrorClass,
  ZodCompileAsyncError: ZodCompileAsyncErrorClass,
  ZodCompileUnsupportedError: ZodCompileUnsupportedErrorClass,
  _ZodString: VldString,
  ZodString: VldString,
  ZodStringFormat: VldString,
  ZodEmail: VldString,
  ZodGUID: VldString,
  ZodUUID: VldString,
  ZodURL: VldString,
  ZodEmoji: VldString,
  ZodNanoID: VldString,
  ZodCUID: VldString,
  ZodCUID2: VldString,
  ZodULID: VldString,
  ZodXID: VldString,
  ZodKSUID: VldString,
  ZodIPv4: VldString,
  ZodMAC: VldString,
  ZodIPv6: VldString,
  ZodCIDRv4: VldString,
  ZodCIDRv6: VldString,
  ZodBase64: VldString,
  ZodBase64URL: VldString,
  ZodE164: VldString,
  ZodJWT: VldString,
  ZodCustomStringFormat: VldString,
  ZodCreditCard: stringFormats.VldStringFormat,
  ZodIBAN: stringFormats.VldStringFormat,
  ZodInstanceOf: VldInstance,
  ZodNumber: VldNumber,
  ZodNumberFormat: VldNumber,
  ZodBoolean: VldBoolean,
  ZodBigInt: VldBigInt,
  ZodBigIntFormat: VldBigInt,
  ZodSymbol: VldSymbol,
  ZodUndefined: VldUndefined,
  ZodNull: VldNull,
  ZodAny: VldAny,
  ZodUnknown: VldUnknown,
  ZodNever: VldNever,
  ZodVoid: VldVoid,
  ZodDate: VldDate,
  ZodArray: VldArray,
  ZodObject: VldObject,
  ZodUnion: VldUnion,
  ZodXor: VldXor,
  ZodDiscriminatedUnion: VldDiscriminatedUnion,
  ZodIntersection: VldIntersection,
  ZodTuple: VldTuple,
  ZodRecord: VldRecord,
  ZodMap: VldMap,
  ZodSet: VldSet,
  ZodEnum: VldEnum,
  ZodLiteral: VldLiteral,
  ZodFile: VldFile,
  ZodTransform: VldBase,
  ZodOptional: VldBase,
  ZodExactOptional: VldBase,
  ZodNullable: VldBase,
  ZodDefault: VldBase,
  ZodPrefault: VldBase,
  ZodNonOptional: VldBase,
  ZodSuccess: VldCustom,
  ZodCatch: VldBase,
  ZodNaN: VldNan,
  ZodPipe: VldBase,
  ZodCodec: VldCodec,
  ZodPreprocess: VldBase,
  ZodReadonly: VldBase,
  ZodTemplateLiteral: VldTemplateLiteral,
  ZodLazy: VldLazy,
  ZodPromise: VldPromise,
  ZodFunction: VldFunction,
  ZodCustom: VldCustom,
  ZodISODateTime: VldString,
  ZodISODate: VldString,
  ZodISOTime: VldString,
  ZodISODuration: VldString,
  $brand: Symbol.for('zod.brand'),
  $output: Symbol.for('zod.output'),
  $input: Symbol.for('zod.input'),
};

/**
 * vV2.enum(): an array (`vV2.enum(["a", "b"])`) or the values as arguments
 * (`vV2.enum("a", "b")`), like v.enum().
 */
function v2EnumFactory<T extends readonly (string | number)[]>(values: T): VldEnumV2<T>;
function v2EnumFactory<const T extends readonly [string | number, ...(string | number)[]]>(
  ...values: T
): VldEnumV2<T>;
function v2EnumFactory(...args: unknown[]): VldEnumV2<readonly (string | number)[]> {
  return VldEnumV2.create(
    (Array.isArray(args[0]) ? args[0] : args) as readonly (string | number)[]
  );
}

/**
 * v3.0: vV2 - drop-in factory that uses V2 validators everywhere.
 * Recommended for new code and migrations from Zod 4.5.
 *
 *   import { vV2 as v } from '@oxog/vld';
 *   const schema = v.object({ email: v.string().email() });
 *
 * The factories below have the same names as on `v` and return the V2
 * implementation (one shared definition plus check objects per chain); `v`
 * has more factories than `vV2`. Speed and memory differences depend on the
 * schema - see docs/PERFORMANCE.md for measured numbers.
 */
export const vV2 = {
  string: () => VldStringV2.create(),
  number: () => VldNumberV2.create(),
  boolean: () => VldBooleanV2.create(),
  date: () => VldDateV2.create(),
  bigint: () => VldBigIntV2.create(),
  int: () => VldNumberV2.create().int(),
  int32: () => VldNumberV2.create().int().min(-2147483648).max(2147483647),
  uint32: () => VldNumberV2.create().uint32(),
  uint64: (message?: string) =>
    VldBigInt.create().min(0n, message).max(18446744073709551615n, message),
  int64: (message?: string) =>
    VldBigInt.create().min(-9223372036854775808n, message).max(9223372036854775807n, message),
  float32: () => VldNumberV2.create().float32(),
  float64: () => VldNumberV2.create().float64(),
  array: <T>(item: VldBase<unknown, T>) => VldArrayV2.create(item),
  tuple: <T extends readonly VldBase<any, any>[]>(...args: unknown[]) =>
    VldTupleV2.create(...((Array.isArray(args[0]) ? args[0] : args) as unknown as T)),
  set: <T>(item: VldBase<unknown, T>) => VldSetV2.create(item),
  map: <K, V>(key: VldBase<unknown, K>, value: VldBase<unknown, V>) => VldMapV2.create(key, value),
  record: <T>(value: VldBase<unknown, T>) => VldRecordV2.create(value),
  union: <T extends readonly VldBase<any, any>[]>(...args: unknown[]) =>
    VldUnionV2.create(...((Array.isArray(args[0]) ? args[0] : args) as unknown as T)),
  intersection: <A, B>(left: VldBase<any, A>, right: VldBase<any, B>) =>
    VldIntersectionV2.create(left, right),
  literal: <T extends string | number | boolean | null | undefined>(value: T) =>
    VldLiteralV2.create(value),
  enum: v2EnumFactory,
  optional: <T>(validator: VldBase<unknown, T>) => VldOptionalV2.create(validator),
  nullable: <T>(validator: VldBase<unknown, T>) => VldNullableV2.create(validator),
  nullish: <T>(validator: VldBase<unknown, T>) => VldNullishV2.create(validator),
  object: objectFactory,
  // Any/Unknown/Void/Never/Null/Undefined/Symbol/Function
  any: () => VldAnyV2.create(),
  unknown: () => VldUnknownV2.create(),
  void: () => VldVoidV2.create(),
  never: () => VldNeverV2.create(),
  null: () => VldNullV2.create(),
  undefined: () => VldUndefinedV2.create(),
  symbol: () => VldSymbolV2.create(),
  function: () => VldFunctionV2.create(),
  coerce: {
    string: () => VldCoerceStringV2.create(),
    number: () => VldCoerceNumberV2.create(),
  },
  transformV2: <TInput, TBase>(
    inner: VldBase<TInput, TBase>,
    transformer: (value: TBase) => TBase | Promise<TBase>
  ) => VldTransformV2.create(inner, transformer),
  refineV2: <TInput, TBase>(
    inner: VldBase<TInput, TBase>,
    predicate: (value: TBase) => boolean | Promise<boolean>,
    message?: string
  ) => VldRefineV2.create(inner, predicate, message),
};

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace v {
  export type infer<T extends VldBase<any, any>> = Infer<T>;
  export type input<T extends VldBase<any, any>> = Input<T>;
  export type output<T extends VldBase<any, any>> = Output<T>;
  export type Schema<Output = any, _Def = any, Input = unknown> = VldBase<Input, Output>;
  export type ZodSchema<Output = any, _Def = any, Input = unknown> = VldBase<Input, Output>;
  export type ZodType<Output = unknown, _Def = unknown, Input = _Def> = VldBase<Input, Output>;
  export type ZodTypeAny = VldBase<any, any>;
  export type ZodTypeDef = any;
  export type ZodError<_T = any> = VldError;
  export type ZodIssue = VldIssue;
  export type ZodObject = VldObject<any, any, Record<string, AnySchema>>;
  export type RefinementCtx = SuperRefineContext;
  export type SafeParseSuccess<T> = {
    readonly success: true;
    readonly data: T;
    readonly error?: undefined;
  };
  export type SafeParseError<_T = unknown> = {
    readonly success: false;
    readonly error: VldError;
    readonly data?: undefined;
  };
  export type SafeParseReturnType<_Input, Output> = ParseResult<Output>;
  export type CustomErrorParams = {
    message?: string;
    path?: PropertyKey[];
    params?: { [k: string]: any };
    fatal?: boolean;
  };
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace z {
  export type infer<T extends VldBase<any, any>> = Infer<T>;
  export type input<T extends VldBase<any, any>> = Input<T>;
  export type output<T extends VldBase<any, any>> = Output<T>;
  export type Schema<Output = any, _Def = any, Input = unknown> = VldBase<Input, Output>;
  export type ZodSchema<Output = any, _Def = any, Input = unknown> = VldBase<Input, Output>;
  export type ZodType<Output = unknown, _Def = unknown, Input = _Def> = VldBase<Input, Output>;
  export type ZodTypeAny = VldBase<any, any>;
  export type ZodTypeDef = any;
  export type ZodError<_T = any> = VldError;
  export type ZodIssue = VldIssue;
  export type ZodObject = VldObject<any, any, Record<string, AnySchema>>;
  export type RefinementCtx = SuperRefineContext;
  export type SafeParseSuccess<T> = {
    readonly success: true;
    readonly data: T;
    readonly error?: undefined;
  };
  export type SafeParseError<_T = unknown> = {
    readonly success: false;
    readonly error: VldError;
    readonly data?: undefined;
  };
  export type SafeParseReturnType<_Input, Output> = ParseResult<Output>;
  export type CustomErrorParams = {
    message?: string;
    path?: PropertyKey[];
    params?: { [k: string]: any };
    fatal?: boolean;
  };
}

export type ZodSchema<Output = any, _Def = any, Input = unknown> = VldBase<Input, Output>;
export type ZodTypeAny = VldBase<any, any>;
export type ZodTypeDef = any;
export type { VldIssue as ZodIssue };
export type {
  SafeParseSuccess,
  SafeParseError,
  SafeParseReturnType,
  CustomErrorParams,
} from './validators/base';

/**
 * Zod-compatible namespace alias.
 */
export const z = v;

// ZodError compatibility - drop-in support for error.issues, .format(), .flatten()
export { toZodError, toZodSafeResult, ZodLikeError } from './zod-error';
export {
  toRetryMessage,
  describeSchema,
  type RetryMessageOptions,
  type DescribeSchemaOptions,
} from './llm-errors';
export type { ZodLikeIssue } from './zod-error';

/**
 * Zod-compatible root-level factory aliases.
 *
 * VLD's primary API remains `v.*`, but Zod exposes most factories directly
 * from the package root. Re-exporting these aliases makes migration less
 * intrusive without changing existing behavior.
 */
export const {
  string,
  number,
  int,
  int32,
  uint32,
  uint64,
  int64,
  float32,
  float64,
  boolean,
  date,
  bigint,
  symbol,
  stringbool,
  array,
  object,
  strictObject,
  looseObject,
  tuple,
  record,
  partialRecord,
  looseRecord,
  set,
  union,
  intersection,
  discriminatedUnion,
  xor,
  keyof,
  literal,
  nativeEnum,
  any,
  unknown,
  nan,
  optional,
  nullable,
  nullish,
  exactOptional,
  nonoptional,
  readonly,
  pipe,
  clone,
  describe,
  meta,
  transform,
  overwrite,
  refine,
  check,
  superRefine,
  property,
  config,
  setErrorMap,
  getErrorMap,
  locales,
  lazy,
  json,
  custom,
  file,
  preprocess,
  coerce,
  email,
  url,
  uuid,
  uuidv4,
  uuidv6,
  uuidv7,
  hostname,
  emoji,
  base64,
  base64url,
  hex,
  jwt,
  nanoid,
  cuid,
  cuid2,
  ulid,
  ipv4,
  ipv6,
  mac,
  cidrv4,
  cidrv6,
  creditCard,
  e164,
  hash,
  iso,
  stringFormat,
  normalize,
  slugify,
  mime,
  xid,
  guid,
  httpUrl,
  ksuid,
  regexes,
  templateLiteral,
  base64Bytes,
  hexBytes,
  uint8Array,
  codec,
  promise,
  prefault,
  parse,
  safeParse,
  parseAsync,
  safeParseAsync,
  decode,
  safeDecode,
  decodeAsync,
  safeDecodeAsync,
  encode,
  safeEncode,
  encodeAsync,
  safeEncodeAsync,
  formatError,
  NEVER,
  // Zod 4.5 AOT compilation
  compile,
  validate,
  validateAsync,
  properties,
  getDiscriminatedOption,
  memoizer,
  toZod,
} = v;

// Zod 4.6 additions that are not part of the destructured `v` namespace above.
export { withParserFn as withParser };
export { COMPILE_INVALID, COMPILE_INVALID as INVALID };
// Zod 4.6 public factories
export const iban = (params?: { message?: string }) => stringFormats.iban(params);
export const currencyCode = (params?: { message?: string }) => stringFormats.currencyCode(params);
export { isValidIBAN } from './validators/string-formats';

const catchFactory = vCatchFactory;
const enumFactory = enumFactoryCompat;
const functionFactory = vFunctionFactory;
const instanceOfFactory = vInstanceofFactory;
const mapFactory = vMapFactory;
const neverFactory = vNeverFactory;
const nullFactory = vNullFactory;
const undefinedFactory = vUndefinedFactory;
const voidFactory = vVoidFactory;
const defaultFactory = vDefaultFactory;
const zodStringFactory = VldString;

export {
  catchFactory as catch,
  defaultFactory as _default,
  enumFactory as enum,
  functionFactory as function,
  functionFactory as _function,
  instanceOfFactory as instanceof,
  mapFactory as mapSchema,
  neverFactory as never,
  nullFactory as null,
  undefinedFactory as undefined,
  voidFactory as void,
  zodStringFactory as _ZodString,
};

export function map<K, V>(key: VldBase<unknown, K>, value: VldBase<unknown, V>): VldMap<K, V>;
export function map<T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E>;
export function map(first: unknown, second: unknown): unknown {
  if (first instanceof VldBase && second instanceof VldBase) {
    return v.map(first, second);
  }
  return mapResult(first as never, second as never);
}

export const minLength = (value: number, message?: ErrorParam): VldString =>
  v.string().min(value, message);
export const maxLength = (value: number, message?: ErrorParam): VldString =>
  v.string().max(value, message);
export const length = (value: number, message?: ErrorParam): VldString =>
  v.string().length(value, message);
export const regex = (pattern: RegExp, message?: ErrorParam): VldString =>
  v.string().regex(pattern, message);
export const startsWith = (value: string, message?: ErrorParam): VldString =>
  v.string().startsWith(value, message);
export const endsWith = (value: string, message?: ErrorParam): VldString =>
  v.string().endsWith(value, message);
export const includes = (value: string, message?: ErrorParam): VldString =>
  v.string().includes(value, message);
export const trim = (): VldString => v.string().trim();
export const toLowerCase = (): VldString => v.string().toLowerCase();
export const lowercase = toLowerCase;
export const toUpperCase = (): VldString => v.string().toUpperCase();
export const uppercase = toUpperCase;
export const gt = (value: number, message?: ErrorParam): VldNumber => v.number().gt(value, message);
export const gte = (value: number, message?: ErrorParam): VldNumber =>
  v.number().gte(value, message);
export const lt = (value: number, message?: ErrorParam): VldNumber => v.number().lt(value, message);
export const lte = (value: number, message?: ErrorParam): VldNumber =>
  v.number().lte(value, message);
export const positive = (message?: ErrorParam): VldNumber => v.number().positive(message);
export const negative = (message?: ErrorParam): VldNumber => v.number().negative(message);
export const nonnegative = (message?: ErrorParam): VldNumber => v.number().nonnegative(message);
export const nonpositive = (message?: ErrorParam): VldNumber => v.number().nonpositive(message);
export const multipleOf = (value: number, message?: ErrorParam): VldNumber =>
  v.number().multipleOf(value, message);
export const minSize = minLength;
export const maxSize = maxLength;
export const size = length;

// ============================================
// Result Pattern (v1.5+ features)
// ============================================

export type { Result, VldResult } from './compat/result';

export {
  Ok,
  Err,
  success,
  failure,
  isOk,
  isErr,
  isResult,
  unwrap,
  unwrapOr,
  mapErr,
  flatMap,
  match,
  tryCatch,
  tryCatchAsync,
  all,
  fromNullable,
  ResultUtils,
} from './compat/result';

// ============================================
// Event Emitter (v1.5+ features)
// ============================================

export {
  // Types
  type EventMap,
  type EventHandler,
  type ListenerOptions,
  type Emitter,
  // Factory functions
  createEmitter,
  createEventBus,
  withEmitter,
} from './compat/emitter';

// ============================================
// VLD Events (v1.5+ features)
// ============================================

export type {
  VldEvents,
  VldEventPayload,
  ParseStartEvent,
  ParseSuccessEvent,
  ParseErrorEvent,
  FieldValidationEvent,
  TransformEvent,
  PluginRegisteredEvent,
  LocaleChangedEvent,
  DebugEvent,
  MetricsEvent,
} from './events';

// ============================================
// Plugin System (v1.5+ features)
// ============================================

export {
  // Kernel
  createVldKernel,
  getVldKernel,
  resetVldKernel,
  usePlugin,
  definePlugin,
  // Types
  type VldContext,
  type VldPlugin,
  type VldKernelInstance,
  type VldKernelOptions,
  type ValidatorFactory,
  type TransformFactory,
  type CodecFactory,
  type HookContext,
  type PluginBuilder,
  type PluginMeta,
  type PluginHooks,
} from './kernel';

// ============================================
// Logger (v1.5+ features)
// ============================================

export {
  // Logger
  createLogger,
  initLogger,
  getLogger,
  setLogLevel,
  enableDebug,
  disableLogging,
  createNoOpLogger,
  // Types
  type Logger,
  type LoggerOptions,
  type LogLevel,
  type LogEntry,
  type LogHandler,
} from './logger';

// ============================================
// Pigment - Colored Output (v1.5+ features)
// ============================================

export {
  pigment,
  supportsColor,
  bold,
  dim,
  italic,
  underline,
  red,
  green,
  yellow,
  blue,
  magenta,
  cyan,
  white,
  gray,
  grey,
  strip,
  vldTheme,
  createTheme,
  type Theme,
} from './pigment';

// ============================================
// JSON Schema Support (v2.1+ features)
// ============================================

export {
  toJSONSchema,
  fromJSONSchema,
  type JSONSchemaDefinition,
  type ToJSONSchemaOptions,
} from './utils/json-schema';

// For backward compatibility during migration
export default v;

// ============================================
// Zod 4.5 AOT compilation (compile/validate)
// ============================================
//
// `compile`, `validate`, `validateAsync`, `properties`, `getDiscriminatedOption`,
// `memoizer`, `toZod` are already re-exported through the `v` namespace
// destructure above. `ZodCompileAsyncError` and `ZodCompileUnsupportedError`
// are the public class names that Zod 4.5 exposes; we re-export them as
// standalone values so `import { ZodCompileAsyncError } from '@oxog/vld'`
// works as a drop-in.

export {
  compileFn as zodCompileFn,
  ZodCompileAsyncError,
  ZodCompileUnsupportedError,
} from './compile';
