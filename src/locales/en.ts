import { type LocaleMessages } from './types';

export const en: LocaleMessages = {
  // String validation messages
  invalidString: 'Invalid string',
  stringMin: (min: number) => `Too small: expected string to have >=${min} characters`,
  stringMax: (max: number) => `Too big: expected string to have <=${max} characters`,
  stringLength: (length: number) => `String must be exactly ${length} characters`,
  stringEmail: 'Invalid email address',
  stringUrl: 'Invalid URL',
  stringUuid: 'Invalid UUID',
  stringRegex: 'Invalid format',
  stringStartsWith: (prefix: string) => `String must start with "${prefix}"`,
  stringEndsWith: (suffix: string) => `String must end with "${suffix}"`,
  stringIncludes: (substring: string) => `String must include "${substring}"`,
  stringIp: 'Invalid IP address',
  stringIpv4: 'Invalid IPv4 address',
  stringIpv6: 'Invalid IPv6 address',
  stringEmpty: 'String must not be empty',

  // Number validation messages
  invalidNumber: 'Invalid number',
  numberMin: (min: number) => `Too small: expected number to be >=${min}`,
  numberMax: (max: number) => `Too big: expected number to be <=${max}`,
  numberInt: 'Invalid input: expected int, received number',
  numberPositive: 'Too small: expected number to be >0',
  numberNegative: 'Too big: expected number to be <0',
  numberNonnegative: 'Too small: expected number to be >=0',
  numberNonpositive: 'Too big: expected number to be <=0',
  numberFinite: 'Number must be finite',
  numberSafe: 'Number must be a safe integer',
  numberMultipleOf: (value: number) => `Number must be a multiple of ${value}`,

  // Boolean validation messages
  invalidBoolean: 'Invalid boolean',

  // Date validation messages
  invalidDate: 'Invalid date',
  dateMin: (date: Date) => `Date must be after ${date.toISOString()}`,
  dateMax: (date: Date) => `Date must be before ${date.toISOString()}`,

  // Object validation messages
  invalidObject: 'Invalid object',
  unexpectedKeys: (keys: string[]) => `Unexpected keys: ${keys.join(', ')}`,
  requiredField: (field: string) => `Required field "${field}" is missing`,

  // Array validation messages
  invalidArray: 'Invalid array',
  arrayMin: (min: number) => `Too small: expected array to have >=${min} items`,
  arrayMax: (max: number) => `Too big: expected array to have <=${max} items`,
  arrayLength: (length: number) => `Array must have exactly ${length} items`,
  arrayEmpty: 'Array must not be empty',
  arrayItem: (index: number, error: string) => `Invalid item at index ${index}: ${error}`,

  // Object field validation
  objectField: (field: string, error: string) => `Invalid field "${field}": ${error}`,

  // Union validation messages
  // Zod's en default for invalid_union is the bare "Invalid input".
  unionNoMatch: () => `Invalid input`,

  // Intersection validation messages
  intersectionError: (error: string) => `Intersection validation failed: ${error}`,

  // Literal validation messages
  literalExpected: (expected: string, received: string) => `Expected ${expected}, got ${received}`,

  // Enum validation messages
  enumExpected: (values: any[], received: string) =>
    `Expected one of [${values.join(', ')}], got ${received}`,

  // Special type validation messages
  expectedUndefined: 'Expected undefined',
  neverType: 'Never type cannot be parsed',

  // New advanced type validation messages
  invalidBigint: 'Invalid bigint',
  invalidSymbol: 'Invalid symbol',
  invalidTuple: 'Invalid tuple',
  tupleLength: (expected: number, received: number) =>
    `Tuple must have exactly ${expected} elements, got ${received}`,
  invalidRecord: 'Invalid record',
  invalidSet: 'Invalid set',
  invalidMap: 'Invalid map',

  // Transformation and refinement messages
  transformError: (error: string) => `Transform failed: ${error}`,
  refinementError: (error: string) => `Refinement failed: ${error}`,
  customValidationError: (error: string) => `Custom validation failed: ${error}`,

  // Coercion messages
  coercionFailed: (type: string, value: unknown) =>
    `Cannot coerce ${JSON.stringify(value)} to ${type}`,

  // Codec messages
  codecDecodeFailed: 'Failed to decode value',
  codecEncodeFailed: 'Failed to encode value',
  codecAsyncNotSupported: 'Async codec operations require using parseAsync/encodeAsync methods',

  // Base64/Hex messages
  invalidBase64: 'Invalid base64 string',
  invalidHex: 'Invalid hexadecimal string',

  // Uint8Array messages
  expectedUint8Array: 'Expected Uint8Array',
  uint8ArrayMinLength: (min: number) => `Uint8Array must have at least ${min} bytes`,
  uint8ArrayMaxLength: (max: number) => `Uint8Array must have at most ${max} bytes`,
  uint8ArrayExactLength: (length: number) => `Uint8Array must have exactly ${length} bytes`,

  // Generic type error messages
  expectedString: 'Expected string',
  stringExpected: (received: string, expected: string) => `Expected ${expected}, got ${received}`,
  stringBoolExpected: (validValues: string, received: string) =>
    `Invalid boolean string. Expected one of: ${validValues}, got "${received}"`,
  invalidJson: 'Invalid JSON',
  stringPatternInvalid: 'String does not match the required pattern',

  // File validation messages
  invalidFile: 'Expected a File object',
  fileNotSupported: 'File API not supported in this environment',
  fileMinSize: (min: number) => `File size must be at least ${min} bytes`,
  fileMaxSize: (max: number) => `File size must not exceed ${max} bytes`,
  fileMimeType: (allowed: string[]) => `Invalid file type. Expected: ${allowed.join(', ')}`,

  // Function validation messages
  invalidFunction: 'Expected a function',

  // CIDR validation messages
  stringCidrv4: 'Invalid IPv4 CIDR block',
  stringCidrv6: 'Invalid IPv6 CIDR block',

  // Safe extend validation messages
  safeExtendOverlap: (keys: string[]) =>
    `Cannot override existing keys: ${keys.join(', ')}. Use extend() if you want to override.`,
};
