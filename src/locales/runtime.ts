import type { Locale, LocaleMessages } from './types';
import { en } from './en';

const loadedLocales = new Map<Locale, LocaleMessages>([['en', en]]);
const translatedLocales = new Set<Locale>(['en']);

let currentLocale: Locale = 'en';
let currentMessages: LocaleMessages = en;

export function registerLocale(locale: Locale, messages: LocaleMessages): void {
  loadedLocales.set(locale, messages);
  translatedLocales.add(locale);
}

export function registerFallbackLocale(locale: Locale): void {
  loadedLocales.set(locale, en);
}

export function setLocale(locale: Locale): void {
  const messages = loadedLocales.get(locale);
  if (!messages) {
    throw new Error(`Unsupported locale: ${locale}`);
  }
  currentLocale = locale;
  currentMessages = messages;
}

export function getLocale(): Locale {
  return currentLocale;
}

export function getMessages(): LocaleMessages {
  return currentMessages;
}

export function getMessagesForLocale(locale: Locale): LocaleMessages {
  return loadedLocales.get(locale) || en;
}

export function isLocaleLoaded(locale: Locale): boolean {
  return loadedLocales.has(locale);
}

export function isLocaleSupported(locale: Locale): boolean {
  return translatedLocales.has(locale);
}

export function getSupportedLocales(): Locale[] {
  return [...translatedLocales];
}

/**
 * A default message, rendered in the locale active when it is read - when a
 * check fails - rather than when the schema is built, so schemas created at
 * module load follow a later setLocale() (Zod resolves its locale per issue).
 * User-supplied messages stay plain strings.
 */
export class LocalizedMessage {
  constructor(private readonly renderIn: (messages: LocaleMessages) => string) {}

  toString(): string {
    return this.renderIn(currentMessages);
  }
}

/** A message stored on a schema: user text, or a default rendered on failure. */
export type Message = string | LocalizedMessage;

/** The text of a stored message, in the current locale. */
export function messageText(message: Message): string {
  return typeof message === 'string' ? message : message.toString();
}

/** messageText() for an optional message. */
export function optionalMessageText(message: Message | undefined): string | undefined {
  return message === undefined ? undefined : messageText(message);
}

type LocalizedMessages = {
  readonly [K in keyof LocaleMessages]: LocaleMessages[K] extends (...args: infer A) => string
    ? (...args: A) => LocalizedMessage
    : LocalizedMessage;
};

/**
 * `getMessages()` for schema builders: the same keys, returning messages that
 * are rendered in the locale active when the check fails.
 */
export const localized: LocalizedMessages = Object.fromEntries(
  Object.keys(en).map((key) => {
    const k = key as keyof LocaleMessages;
    return [
      k,
      typeof en[k] === 'function'
        ? (...args: unknown[]) =>
            new LocalizedMessage((m) => (m[k] as (...a: unknown[]) => string)(...args))
        : new LocalizedMessage((m) => m[k] as string),
    ];
  })
) as unknown as LocalizedMessages;

/** True when the current messages are the built-in English table (also used by untranslated locale codes). */
export function isEnglishMessages(): boolean {
  return currentMessages === en;
}

let wrapperFor: LocaleMessages | undefined;
let wrapperBefore = '';
let wrapperBetween = '';

/**
 * Length of the current locale's object-field wrapper (`objectField`, e.g.
 * 'Invalid field "x": ') at the start of `message`, or 0 when the message is
 * not wrapped. Lets containers keep one field prefix in every locale.
 */
export function fieldWrapperLength(message: string): number {
  if (wrapperFor !== currentMessages) {
    const template = currentMessages.objectField('\u0000', '\u0001');
    const field = template.indexOf('\u0000');
    wrapperBefore = template.slice(0, field);
    wrapperBetween = template.slice(field + 1, template.indexOf('\u0001'));
    wrapperFor = currentMessages;
  }
  if (!message.startsWith(wrapperBefore)) return 0;
  const end = message.indexOf(wrapperBetween, wrapperBefore.length);
  return end < 0 ? 0 : end + wrapperBetween.length;
}

/** Exact-length defaults depend on which side of the bound failed. */
export function exactLengthMessage(
  message: Message,
  origin: 'string' | 'array',
  size: number,
  short: boolean
): string {
  if (typeof message === 'string' || !isEnglishMessages()) return messageText(message);
  const unit = origin === 'string' ? 'characters' : 'items';
  return `Too ${short ? 'small' : 'big'}: expected ${origin} to have exactly ${size} ${unit}`;
}

export function regexMessage(pattern: RegExp): LocalizedMessage {
  return new LocalizedMessage((m) =>
    m === en ? `Invalid string: must match pattern ${pattern}` : m.stringRegex
  );
}

/** Render the allowed values on Zod's English invalid_value issues. */
export function expectedValuesMessage(values: readonly unknown[]): string {
  const options = values.map((value) => {
    if (typeof value === 'string') return `"${value}"`;
    if (typeof value === 'bigint') return `${value}n`;
    return String(value);
  });
  return options.length === 1
    ? `Invalid input: expected ${options[0]}`
    : `Invalid option: expected one of ${options.join('|')}`;
}
