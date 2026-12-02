/**
 * VLD Lazy Locale System
 *
 * This module provides lazy loading for locale files to reduce bundle size.
 * English is always bundled as a fallback; other languages are loaded on demand.
 *
 * @example
 * ```typescript
 * // Async loading (recommended for web apps)
 * import { setLocaleAsync, getMessages } from '@oxog/vld/locales';
 * await setLocaleAsync('tr');
 *
 * // Static import (for SSR or known locales)
 * import { tr } from '@oxog/vld/locales/tr';
 * import { registerLocale } from '@oxog/vld/locales';
 * registerLocale('tr', tr);
 * ```
 */

import type { Locale, LocaleMessages } from './types';
import {
  getLocale,
  getMessages,
  getMessagesForLocale,
  isLocaleLoaded,
  registerLocale,
  setLocale as setRuntimeLocale,
} from './runtime';

// ============================================
// State
// ============================================

// ============================================
// Dynamic Import Registry
// ============================================

type LocaleLoader = () => Promise<LocaleMessages>;

const localeLoaders: Partial<Record<Locale, LocaleLoader>> = {
  // Base languages
  tr: () => import('./tr').then((m) => m.tr),
  es: () => import('./es').then((m) => m.es),
  fr: () => import('./fr').then((m) => m.fr),
  de: () => import('./de').then((m) => m.de),
  it: () => import('./it').then((m) => m.it),
  pt: () => import('./pt').then((m) => m.pt),
  ru: () => import('./ru').then((m) => m.ru),
  ja: () => import('./ja').then((m) => m.ja),
  ko: () => import('./ko').then((m) => m.ko),
  zh: () => import('./zh').then((m) => m.zh),
  ar: () => import('./ar').then((m) => m.ar),
  hi: () => import('./hi').then((m) => m.hi),
  nl: () => import('./nl').then((m) => m.nl),
  pl: () => import('./pl').then((m) => m.pl),

  // Major European Languages
  da: () => import('./da').then((m) => m.da),
  sv: () => import('./sv').then((m) => m.sv),
  no: () => import('./no').then((m) => m.no),
  fi: () => import('./fi').then((m) => m.fi),

  // Major Asian Languages
  th: () => import('./th').then((m) => m.th),
  vi: () => import('./vi').then((m) => m.vi),
  id: () => import('./id').then((m) => m.id),
  bn: () => import('./bn').then((m) => m.bn),

  // African Languages
  sw: () => import('./sw').then((m) => m.sw),
  af: () => import('./af').then((m) => m.af),

  // Tajik (Zod 4.6 parity, v3.0.5)
  tg: () => import('./tg').then((m) => m.tg),

  // 2026-10-27 port
  uk: () => import('./uk').then((m) => m.uk),
  be: () => import('./be').then((m) => m.be),
  bg: () => import('./bg').then((m) => m.bg),
  cs: () => import('./cs').then((m) => m.cs),
  el: () => import('./el').then((m) => m.el),
  hu: () => import('./hu').then((m) => m.hu),
  ro: () => import('./ro').then((m) => m.ro),
  hr: () => import('./hr').then((m) => m.hr),
  sl: () => import('./sl').then((m) => m.sl),
  he: () => import('./he').then((m) => m.he),
  az: () => import('./az').then((m) => m.az),
  ca: () => import('./ca').then((m) => m.ca),
  eo: () => import('./eo').then((m) => m.eo),
  fa: () => import('./fa').then((m) => m.fa),
  'fr-CA': () => import('./fr-CA').then((m) => m.frCA),
  is: () => import('./is').then((m) => m.is),
  lt: () => import('./lt').then((m) => m.lt),
  mk: () => import('./mk').then((m) => m.mk),
  ms: () => import('./ms').then((m) => m.ms),
  nn: () => import('./nn').then((m) => m.nn),
  ur: () => import('./ur').then((m) => m.ur),
  uz: () => import('./uz').then((m) => m.uz),
  'zh-CN': () => import('./zh-CN').then((m) => m.zhCN),
  'zh-TW': () => import('./zh-TW').then((m) => m.zhTW),
  hy: () => import('./hy').then((m) => m.hy),
  ka: () => import('./ka').then((m) => m.ka),
  ta: () => import('./ta').then((m) => m.ta),
  tk: () => import('./tk').then((m) => m.tk),
  ps: () => import('./ps').then((m) => m.ps),
  ckb: () => import('./ckb').then((m) => m.ckb),
  yo: () => import('./yo').then((m) => m.yo),
  km: () => import('./km').then((m) => m.km),
  ota: () => import('./ota').then((m) => m.ota),
  kh: () => import('./kh').then((m) => m.kh),
  ua: () => import('./ua').then((m) => m.ua),

  // Additional translated locales (v2.4.0)
  sk: () => import('./sk').then((m) => m.sk),
  gu: () => import('./gu').then((m) => m.gu),
  kn: () => import('./kn').then((m) => m.kn),
  ne: () => import('./ne').then((m) => m.ne),

  // American Languages
  'pt-BR': () => import('./pt-BR').then((m) => m.ptBR),
  'es-MX': () => import('./es-MX').then((m) => m.esMX),
};

/**
 * Own-property lookup: a locale code is untrusted input, and names such as
 * "constructor" or "toString" must not resolve through Object.prototype.
 */
function getLoader(locale: Locale): LocaleLoader | undefined {
  return Object.prototype.hasOwnProperty.call(localeLoaders, locale)
    ? localeLoaders[locale]
    : undefined;
}

// ============================================
// Public API
// ============================================

/**
 * Set the current locale asynchronously (lazy loading)
 * This is the recommended way to load locales in web applications.
 *
 * @param locale - The locale to set
 * @throws Error if the locale is not supported
 *
 * @example
 * ```typescript
 * await setLocaleAsync('tr');
 * // Now all validation errors will be in Turkish
 * ```
 */
let latestLocaleRequest = 0;

export async function setLocaleAsync(locale: Locale): Promise<void> {
  // Concurrent calls must resolve to the most recently requested locale, not
  // whichever loader happens to finish last.
  const request = ++latestLocaleRequest;

  // If already loaded, just switch
  if (isLocaleLoaded(locale)) {
    setRuntimeLocale(locale);
    return;
  }

  // If English, it's already bundled
  if (locale === 'en') {
    setRuntimeLocale('en');
    return;
  }

  // Try to load dynamically
  const loader = getLoader(locale);
  if (!loader) {
    console.warn(`Locale "${locale}" not available. Falling back to English.`);
    setRuntimeLocale('en');
    return;
  }

  try {
    const messages = await loader();
    registerLocale(locale, messages);
    if (request === latestLocaleRequest) {
      setRuntimeLocale(locale);
    }
  } catch (error) {
    console.warn(`Failed to load locale "${locale}". Falling back to English.`, error);
    if (request === latestLocaleRequest) {
      setRuntimeLocale('en');
    }
  }
}

/**
 * Set the current locale synchronously
 * Only works if the locale has been pre-loaded or registered.
 *
 * @param locale - The locale to set
 * @throws Error if the locale is not preloaded
 *
 * @example
 * ```typescript
 * import { tr } from '@oxog/vld/locales/tr';
 * import { registerLocale, setLocale } from '@oxog/vld/locales';
 * registerLocale('tr', tr);
 * setLocale('tr'); // Now works synchronously
 * ```
 */
export function setLocale(locale: Locale): void {
  if (isLocaleLoaded(locale)) {
    // A synchronous switch supersedes any setLocaleAsync still loading.
    latestLocaleRequest++;
    setRuntimeLocale(locale);
    return;
  }

  throw new Error(
    `Locale "${locale}" not preloaded. Use setLocaleAsync() for lazy loading ` +
      `or import the locale directly: import { ${locale} } from '@oxog/vld/locales/${locale}'`
  );
}

/**
 * Register a locale for synchronous access
 * Use this after importing a locale file directly.
 *
 * @param locale - The locale code
 * @param messages - The locale messages object
 *
 * @example
 * ```typescript
 * import { tr } from '@oxog/vld/locales/tr';
 * import { registerLocale } from '@oxog/vld/locales';
 * registerLocale('tr', tr);
 * ```
 */
/**
 * Check if a locale is supported (can be lazy loaded)
 *
 * @param locale - The locale to check
 */
export function isLocaleSupported(locale: Locale): boolean {
  return locale === 'en' || getLoader(locale) !== undefined;
}

/**
 * Get list of all supported locales
 */
export function getSupportedLocales(): Locale[] {
  return ['en', ...Object.keys(localeLoaders)] as Locale[];
}

/**
 * Preload multiple locales in parallel
 * Useful for SSR or when you know which locales will be needed.
 *
 * @param locales - Array of locale codes to preload
 *
 * @example
 * ```typescript
 * // Preload Turkish, German, and French
 * await preloadLocales(['tr', 'de', 'fr']);
 * ```
 */
export async function preloadLocales(locales: Locale[]): Promise<void> {
  await Promise.all(
    locales.map(async (locale) => {
      if (!isLocaleLoaded(locale) && locale !== 'en') {
        const loader = getLoader(locale);
        if (loader) {
          try {
            const messages = await loader();
            registerLocale(locale, messages);
          } catch {
            // Silently ignore preload failures
          }
        }
      }
    })
  );
}

// ============================================
// Re-export types
// ============================================

export type { Locale, LocaleMessages } from './types';
export { getLocale, getMessages, getMessagesForLocale, isLocaleLoaded, registerLocale };
