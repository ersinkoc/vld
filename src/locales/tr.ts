import { type LocaleMessages } from './types';

const typeNames: Record<string, string> = { nan: 'NaN' };

export const tr: LocaleMessages = {
  // String validation messages
  invalidString: 'Geçersiz metin',
  stringMin: (min: number) => `Çok küçük: beklenen string >=${min} karakter`,
  stringMax: (max: number) => `Çok büyük: beklenen string <=${max} karakter`,
  stringLength: (length: number) => `Metin tam olarak ${length} karakter olmalı`,
  stringEmail: 'Geçersiz e-posta adresi',
  stringUrl: 'Geçersiz URL',
  stringUuid: 'Geçersiz UUID',
  stringRegex: 'Geçersiz format',
  stringStartsWith: (prefix: string) => `Metin "${prefix}" ile başlamalı`,
  stringEndsWith: (suffix: string) => `Metin "${suffix}" ile bitmeli`,
  stringIncludes: (substring: string) => `Metin "${substring}" içermeli`,
  stringIp: 'Geçersiz IP adresi',
  stringIpv4: 'Geçersiz IPv4 adresi',
  stringIpv6: 'Geçersiz IPv6 adresi',
  stringEmpty: 'Metin boş olmamalı',

  // Number validation messages
  invalidNumber: 'Geçersiz sayı',
  numberMin: (min: number) => `Çok küçük: beklenen number >=${min}`,
  numberMax: (max: number) => `Çok büyük: beklenen number <=${max}`,
  numberInt: 'Sayı tam sayı olmalı',
  numberPositive: 'Sayı pozitif olmalı',
  numberNegative: 'Sayı negatif olmalı',
  numberNonnegative: 'Sayı negatif olmamalı',
  numberNonpositive: 'Sayı pozitif olmamalı',
  numberFinite: 'Sayı sonlu olmalı',
  numberSafe: 'Sayı güvenli tam sayı olmalı',
  numberMultipleOf: (value: number) => `Sayı ${value}'nin katı olmalı`,

  // Boolean validation messages
  invalidBoolean: 'Geçersiz boolean',

  // Date validation messages
  invalidDate: 'Geçersiz tarih',
  dateMin: (date: Date) => `Tarih ${date.toISOString()} sonrasında olmalı`,
  dateMax: (date: Date) => `Tarih ${date.toISOString()} öncesinde olmalı`,

  // Object validation messages
  invalidObject: 'Geçersiz nesne',
  unexpectedKeys: (keys: string[]) => `Beklenmeyen anahtarlar: ${keys.join(', ')}`,
  requiredField: (field: string) => `"${field}" alanı zorunludur ancak eksik`,

  // Array validation messages
  invalidArray: 'Geçersiz dizi',
  arrayMin: (min: number) => `Çok küçük: beklenen array >=${min} öğe`,
  arrayMax: (max: number) => `Çok büyük: beklenen array <=${max} öğe`,
  arrayLength: (length: number) => `Dizi tam olarak ${length} eleman içermeli`,
  arrayEmpty: 'Dizi boş olmamalı',
  arrayItem: (index: number, error: string) => `${index} indeksindeki eleman geçersiz: ${error}`,

  // Object field validation
  objectField: (field: string, error: string) => `"${field}" alanı geçersiz: ${error}`,

  // Union validation messages
  unionNoMatch: (errors: string[]) => `Hiçbir union üyesi eşleşmedi: ${errors.join(', ')}`,

  // Intersection validation messages
  intersectionError: (error: string) => `Intersection doğrulaması başarısız: ${error}`,

  // Literal validation messages
  literalExpected: (expected: string, received: string) =>
    `${expected} beklendi, ${received} alındı`,

  // Enum validation messages
  enumExpected: (values: any[], received: string) =>
    `[${values.join(', ')}] değerlerinden biri beklendi, ${received} alındı`,

  // Special type validation messages
  expectedUndefined: 'Undefined beklendi',
  neverType: 'Never tipi parse edilemez',

  // New advanced type validation messages
  invalidBigint: 'Geçersiz bigint',
  invalidSymbol: 'Geçersiz symbol',
  invalidTuple: 'Geçersiz tuple',
  tupleLength: (expected: number, received: number) =>
    `Tuple tam olarak ${expected} elemana sahip olmalı, ${received} aldı`,
  invalidRecord: 'Geçersiz record',
  invalidSet: 'Geçersiz set',
  invalidMap: 'Geçersiz map',

  // Transformation and refinement messages
  transformError: (error: string) => `Dönüştürme başarısız: ${error}`,
  refinementError: (error: string) => `Doğrulama başarısız: ${error}`,
  customValidationError: (error: string) => `Özel doğrulama başarısız: ${error}`,

  // Coercion messages
  coercionFailed: (type: string, value: unknown) =>
    `${JSON.stringify(value)} değeri ${type} tipine dönüştürülemez`,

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
    `Geçersiz değer: beklenen ${typeNames[expected] ?? expected}, alınan ${typeNames[received] ?? received}`,
  stringBoolExpected: (validValues: string, received: string) =>
    `Geçersiz boolean string. Şunlardan biri olmalı: ${validValues}, alınan: "${received}"`,
  invalidJson: 'Geçersiz JSON',
  stringPatternInvalid: 'Dize gerekli kalıpla eşleşmiyor',

  // File validation messages
  invalidFile: 'Expected a File object',
  fileNotSupported: 'File API not supported in this environment',
  fileMinSize: (min: number) => `File size must be at least ${min} bytes`,
  fileMaxSize: (max: number) => `File size must not exceed ${max} bytes`,
  fileMimeType: (allowed: string[]) => `Invalid file type. Expected: ${allowed.join(', ')}`,

  // Function validation messages
  invalidFunction: 'Bir fonksiyon bekleniyor',

  // CIDR validation messages
  stringCidrv4: 'Geçersiz IPv4 CIDR bloğu',
  stringCidrv6: 'Geçersiz IPv6 CIDR bloğu',

  // Safe extend validation messages
  safeExtendOverlap: (keys: string[]) =>
    `Mevcut anahtarlar üzerine yazılamaz: ${keys.join(', ')}. Üzerine yazmak istiyorsanız extend() kullanın.`,
};
