import { type LocaleMessages } from './types';

const typeNames: Record<string, string> = { number: 'số', array: 'mảng', nan: 'NaN' };

export const vi: LocaleMessages = {
  // String validation messages
  invalidString: 'Chuỗi không hợp lệ',
  stringMin: (min: number) => `Chuỗi phải có ít nhất ${min} ký tự`,
  stringMax: (max: number) => `Chuỗi không được quá ${max} ký tự`,
  stringLength: (length: number) => `Chuỗi phải có chính xác ${length} ký tự`,
  stringEmail: 'Địa chỉ email không hợp lệ',
  stringUrl: 'URL không hợp lệ',
  stringUuid: 'UUID không hợp lệ',
  stringRegex: 'Định dạng không hợp lệ',
  stringStartsWith: (prefix: string) => `Chuỗi phải bắt đầu bằng "${prefix}"`,
  stringEndsWith: (suffix: string) => `Chuỗi phải kết thúc bằng "${suffix}"`,
  stringIncludes: (substring: string) => `Chuỗi phải chứa "${substring}"`,
  stringIp: 'Địa chỉ IP không hợp lệ',
  stringIpv4: 'Địa chỉ IPv4 không hợp lệ',
  stringIpv6: 'Địa chỉ IPv6 không hợp lệ',
  stringEmpty: 'Chuỗi không được để trống',

  // Number validation messages
  invalidNumber: 'Số không hợp lệ',
  numberMin: (min: number) => `Số phải ít nhất là ${min}`,
  numberMax: (max: number) => `Số không được vượt quá ${max}`,
  numberInt: 'Số phải là số nguyên',
  numberPositive: 'Số phải là số dương',
  numberNegative: 'Số phải là số âm',
  numberNonnegative: 'Số không được là số âm',
  numberNonpositive: 'Số không được là số dương',
  numberFinite: 'Số phải là số hữu hạn',
  numberSafe: 'Số phải là số nguyên an toàn',
  numberMultipleOf: (value: number) => `Số phải là bội số của ${value}`,

  // Boolean validation messages
  invalidBoolean: 'Giá trị boolean không hợp lệ',

  // Date validation messages
  invalidDate: 'Ngày không hợp lệ',
  dateMin: (date: Date) => `Ngày phải sau ${date.toISOString()}`,
  dateMax: (date: Date) => `Ngày phải trước ${date.toISOString()}`,

  // Object validation messages
  invalidObject: 'Đối tượng không hợp lệ',
  unexpectedKeys: (keys: string[]) => `Khóa không mong muốn: ${keys.join(', ')}`,
  requiredField: (field: string) => `Required field "${field}" is missing`,

  // Array validation messages
  invalidArray: 'Mảng không hợp lệ',
  arrayMin: (min: number) => `Mảng phải có ít nhất ${min} phần tử`,
  arrayMax: (max: number) => `Mảng không được quá ${max} phần tử`,
  arrayLength: (length: number) => `Mảng phải có chính xác ${length} phần tử`,
  arrayEmpty: 'Mảng không được để trống',
  arrayItem: (index: number, error: string) => `Phần tử không hợp lệ tại vị trí ${index}: ${error}`,

  // Object field validation
  objectField: (field: string, error: string) => `Trường "${field}" không hợp lệ: ${error}`,

  // Union validation messages
  unionNoMatch: (errors: string[]) => `Không có thành viên union nào khớp: ${errors.join(', ')}`,

  // Intersection validation messages
  intersectionError: (error: string) => `Xác thực intersection thất bại: ${error}`,

  // Literal validation messages
  literalExpected: (expected: string, received: string) =>
    `Mong đợi ${expected}, nhận được ${received}`,

  // Enum validation messages
  enumExpected: (values: any[], received: string) =>
    `Mong đợi một trong [${values.join(', ')}], nhận được ${received}`,

  // Special type validation messages
  expectedUndefined: 'Mong đợi undefined',
  neverType: 'Không thể phân tích kiểu never',

  // New advanced type validation messages
  invalidBigint: 'Bigint không hợp lệ',
  invalidSymbol: 'Ký hiệu không hợp lệ',
  invalidTuple: 'Tuple không hợp lệ',
  tupleLength: (expected: number, received: number) =>
    `Tuple phải có chính xác ${expected} phần tử, nhận được ${received}`,
  invalidRecord: 'Record không hợp lệ',
  invalidSet: 'Set không hợp lệ',
  invalidMap: 'Map không hợp lệ',

  // Transformation and refinement messages
  transformError: (error: string) => `Biến đổi thất bại: ${error}`,
  refinementError: (error: string) => `Tinh chế thất bại: ${error}`,
  customValidationError: (error: string) => `Xác thực tùy chỉnh thất bại: ${error}`,

  // Coercion messages
  coercionFailed: (type: string, value: unknown) =>
    `Không thể ép kiểu ${JSON.stringify(value)} thành ${type}`,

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
  stringExpected: (received: string, expected: string) =>
    `Đầu vào không hợp lệ: mong đợi ${typeNames[expected] ?? expected}, nhận được ${typeNames[received] ?? received}`,
  stringBoolExpected: (validValues: string, received: string) =>
    `Chuỗi boolean không hợp lệ. Mong đợi một trong các: ${validValues}, nhận được: "${received}"`,
  invalidJson: 'JSON không hợp lệ',
  stringPatternInvalid: 'Chuỗi không khớp với mẫu bắt buộc',

  // File validation messages
  invalidFile: 'Expected a File object',
  fileNotSupported: 'File API not supported in this environment',
  fileMinSize: (min: number) => `File size must be at least ${min} bytes`,
  fileMaxSize: (max: number) => `File size must not exceed ${max} bytes`,
  fileMimeType: (allowed: string[]) => `Invalid file type. Expected: ${allowed.join(', ')}`,
  // Function validation messages
  invalidFunction: 'Mong đợi một hàm',

  // CIDR validation messages
  stringCidrv4: 'Khối CIDR IPv4 không hợp lệ',
  stringCidrv6: 'Khối CIDR IPv6 không hợp lệ',

  // Safe extend validation messages
  safeExtendOverlap: (keys: string[]) =>
    `Không thể ghi đè các khóa hiện có: ${keys.join(', ')}. Sử dụng extend() để ghi đè.`,
};
