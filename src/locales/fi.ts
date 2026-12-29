import { type LocaleMessages } from './types';

const typeNames: Record<string, string> = { nan: 'NaN' };

export const fi: LocaleMessages = {
  // String validation messages
  invalidString: 'Virheellinen merkkijono',
  stringMin: (min: number) => `Merkkijonon tulee olla vähintään ${min} merkkiä pitkä`,
  stringMax: (max: number) => `Merkkijono saa olla enintään ${max} merkkiä pitkä`,
  stringLength: (length: number) => `Merkkijonon tulee olla täsmälleen ${length} merkkiä pitkä`,
  stringEmail: 'Virheellinen sähköpostiosoite',
  stringUrl: 'Virheellinen URL',
  stringUuid: 'Virheellinen UUID',
  stringRegex: 'Virheellinen muoto',
  stringStartsWith: (prefix: string) => `Merkkijonon tulee alkaa merkeillä "${prefix}"`,
  stringEndsWith: (suffix: string) => `Merkkijonon tulee päättyä merkkeihin "${suffix}"`,
  stringIncludes: (substring: string) => `Merkkijonon tulee sisältää "${substring}"`,
  stringIp: 'Virheellinen IP-osoite',
  stringIpv4: 'Virheellinen IPv4-osoite',
  stringIpv6: 'Virheellinen IPv6-osoite',
  stringEmpty: 'Merkkijono ei saa olla tyhjä',

  // Number validation messages
  invalidNumber: 'Virheellinen luku',
  numberMin: (min: number) => `Luvun tulee olla vähintään ${min}`,
  numberMax: (max: number) => `Luku saa olla enintään ${max}`,
  numberInt: 'Luvun tulee olla kokonaisluku',
  numberPositive: 'Luvun tulee olla positiivinen',
  numberNegative: 'Luvun tulee olla negatiivinen',
  numberNonnegative: 'Luku ei saa olla negatiivinen',
  numberNonpositive: 'Luku ei saa olla positiivinen',
  numberFinite: 'Luvun tulee olla äärellinen',
  numberSafe: 'Luvun tulee olla turvallinen kokonaisluku',
  numberMultipleOf: (value: number) => `Luvun tulee olla ${value}:n kerrannainen`,

  // Boolean validation messages
  invalidBoolean: 'Virheellinen totuusarvo',

  // Date validation messages
  invalidDate: 'Virheellinen päivämäärä',
  dateMin: (date: Date) => `Päivämäärän tulee olla ${date.toISOString()} jälkeen`,
  dateMax: (date: Date) => `Päivämäärän tulee olla ennen ${date.toISOString()}`,

  // Object validation messages
  invalidObject: 'Virheellinen objekti',
  unexpectedKeys: (keys: string[]) => `Odottamattomat avaimet: ${keys.join(', ')}`,
  requiredField: (field: string) => `Required field "${field}" is missing`,

  // Array validation messages
  invalidArray: 'Virheellinen taulukko',
  arrayMin: (min: number) => `Taulukossa tulee olla vähintään ${min} alkiota`,
  arrayMax: (max: number) => `Taulukossa saa olla enintään ${max} alkiota`,
  arrayLength: (length: number) => `Taulukossa tulee olla täsmälleen ${length} alkiota`,
  arrayEmpty: 'Taulukko ei saa olla tyhjä',
  arrayItem: (index: number, error: string) => `Virheellinen alkio indeksissä ${index}: ${error}`,

  // Object field validation
  objectField: (field: string, error: string) => `Virheellinen kenttä "${field}": ${error}`,

  // Union validation messages
  unionNoMatch: (errors: string[]) => `Mikään union-jäsen ei täsmännyt: ${errors.join(', ')}`,

  // Intersection validation messages
  intersectionError: (error: string) => `Intersection validointi epäonnistui: ${error}`,

  // Literal validation messages
  literalExpected: (expected: string, received: string) =>
    `Odotettiin ${expected}, saatiin ${received}`,

  // Enum validation messages
  enumExpected: (values: any[], received: string) =>
    `Odotettiin yhtä arvoista [${values.join(', ')}], saatiin ${received}`,

  // Special type validation messages
  expectedUndefined: 'Odotettiin undefined',
  neverType: 'Never-tyyppiä ei voida jäsentää',

  // New advanced type validation messages
  invalidBigint: 'Virheellinen bigint',
  invalidSymbol: 'Virheellinen symboli',
  invalidTuple: 'Virheellinen monikko',
  tupleLength: (expected: number, received: number) =>
    `Monikossa tulee olla täsmälleen ${expected} alkiota, saatiin ${received}`,
  invalidRecord: 'Virheellinen tietue',
  invalidSet: 'Virheellinen Set',
  invalidMap: 'Virheellinen Map',

  // Transformation and refinement messages
  transformError: (error: string) => `Muunnos epäonnistui: ${error}`,
  refinementError: (error: string) => `Hiominen epäonnistui: ${error}`,
  customValidationError: (error: string) => `Mukautettu validointi epäonnistui: ${error}`,

  // Coercion messages
  coercionFailed: (type: string, value: unknown) =>
    `Arvoa ${JSON.stringify(value)} ei voida pakottaa tyyppiin ${type}`,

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
    `Virheellinen tyyppi: odotettiin ${typeNames[expected] ?? expected}, oli ${typeNames[received] ?? received}`,
  stringBoolExpected: (validValues: string, received: string) =>
    `Virheellinen boolean-merkkijono. Yksi seuraavista odotettu: ${validValues}, saatiin: "${received}"`,
  invalidJson: 'Virheellinen JSON',
  stringPatternInvalid: 'Merkkijono ei vastaa vaadittua kuviota',

  // File validation messages
  invalidFile: 'Expected a File object',
  fileNotSupported: 'File API not supported in this environment',
  fileMinSize: (min: number) => `File size must be at least ${min} bytes`,
  fileMaxSize: (max: number) => `File size must not exceed ${max} bytes`,
  fileMimeType: (allowed: string[]) => `Invalid file type. Expected: ${allowed.join(', ')}`,
  // Function validation messages
  invalidFunction: 'Funktiota odotetaan',

  // CIDR validation messages
  stringCidrv4: 'Virheellinen IPv4 CIDR-lohko',
  stringCidrv6: 'Virheellinen IPv6 CIDR-lohko',

  // Safe extend validation messages
  safeExtendOverlap: (keys: string[]) =>
    `Olemassa olevia avaimia ei voi ylikirjoittaa: ${keys.join(', ')}. Käytä extend() ylikirjoittamiseen.`,
};
