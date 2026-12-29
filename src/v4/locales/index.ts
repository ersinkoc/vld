import { ar as arMessages } from '../../locales/ar';
import { az as azMessages } from '../../locales/az';
import { be as beMessages } from '../../locales/be';
import { bg as bgMessages } from '../../locales/bg';
import { bn as bnMessages } from '../../locales/bn';
import { ca as caMessages } from '../../locales/ca';
import { ckb as ckbMessages } from '../../locales/ckb';
import { cs as csMessages } from '../../locales/cs';
import { da as daMessages } from '../../locales/da';
import { de as deMessages } from '../../locales/de';
import { el as elMessages } from '../../locales/el';
import { en as enMessages } from '../../locales/en';
import { eo as eoMessages } from '../../locales/eo';
import { es as esMessages } from '../../locales/es';
import { fa as faMessages } from '../../locales/fa';
import { fi as fiMessages } from '../../locales/fi';
import { fr as frMessages } from '../../locales/fr';
import { frCA as frCAMessages } from '../../locales/fr-CA';
import { gu as guMessages } from '../../locales/gu';
import { he as heMessages } from '../../locales/he';
import { hi as hiMessages } from '../../locales/hi';
import { hr as hrMessages } from '../../locales/hr';
import { hu as huMessages } from '../../locales/hu';
import { hy as hyMessages } from '../../locales/hy';
import { id as idMessages } from '../../locales/id';
import { is as isMessages } from '../../locales/is';
import { it as itMessages } from '../../locales/it';
import { ja as jaMessages } from '../../locales/ja';
import { ka as kaMessages } from '../../locales/ka';
import { kh as khMessages } from '../../locales/kh';
import { km as kmMessages } from '../../locales/km';
import { kn as knMessages } from '../../locales/kn';
import { ko as koMessages } from '../../locales/ko';
import { lt as ltMessages } from '../../locales/lt';
import { mk as mkMessages } from '../../locales/mk';
import { ms as msMessages } from '../../locales/ms';
import { ne as neMessages } from '../../locales/ne';
import { nl as nlMessages } from '../../locales/nl';
import { nn as nnMessages } from '../../locales/nn';
import { no as noMessages } from '../../locales/no';
import { ota as otaMessages } from '../../locales/ota';
import { pl as plMessages } from '../../locales/pl';
import { ps as psMessages } from '../../locales/ps';
import { pt as ptMessages } from '../../locales/pt';
import { ptBR as ptBRMessages } from '../../locales/pt-BR';
import { ro as roMessages } from '../../locales/ro';
import { ru as ruMessages } from '../../locales/ru';
import { sk as skMessages } from '../../locales/sk';
import { sl as slMessages } from '../../locales/sl';
import { sv as svMessages } from '../../locales/sv';
import { tg as tgMessages } from '../../locales/tg';
import { ta as taMessages } from '../../locales/ta';
import { th as thMessages } from '../../locales/th';
import { tk as tkMessages } from '../../locales/tk';
import { tr as trMessages } from '../../locales/tr';
import { ua as uaMessages } from '../../locales/ua';
import { uk as ukMessages } from '../../locales/uk';
import { ur as urMessages } from '../../locales/ur';
import { uz as uzMessages } from '../../locales/uz';
import { vi as viMessages } from '../../locales/vi';
import { yo as yoMessages } from '../../locales/yo';
import { zhCN as zhCNMessages } from '../../locales/zh-CN';
import { zhTW as zhTWMessages } from '../../locales/zh-TW';
import type { Locale, LocaleMessages } from '../../locales/types';
import { getTypeName } from '../../errors-core';

type LocaleIssue = {
  code?: string;
  input?: unknown;
  expected?: string;
  origin?: string;
  format?: string;
  minimum?: number;
  maximum?: number;
};

type LocaleConfig = Readonly<LocaleMessages> & {
  locale: Locale;
  localeError: (issue: LocaleIssue) => string | undefined;
};

function factory(locale: Locale, messages: LocaleMessages): LocaleConfig {
  // Keep the legacy message table accessible alongside the Zod config fields.
  return {
    ...messages,
    locale,
    localeError(issue: LocaleIssue) {
      if (issue.code === 'invalid_type') {
        const received = getTypeName(issue.input);
        return locale === 'en'
          ? `Invalid input: expected ${issue.expected}, received ${received}`
          : messages.stringExpected(received, issue.expected!);
      }
      if (issue.code === 'invalid_format' && issue.format === 'email') return messages.stringEmail;
      const origin = issue.origin;
      if (origin === 'array' || origin === 'string' || origin === 'number') {
        if (issue.code === 'too_small') return messages[`${origin}Min`](issue.minimum!);
        if (issue.code === 'too_big') return messages[`${origin}Max`](issue.maximum!);
      }
      return undefined;
    },
  };
}

export const ar = () => factory('ar', arMessages);
export const az = () => factory('az', azMessages);
export const be = () => factory('be', beMessages);
export const bg = () => factory('bg', bgMessages);
export const bn = () => factory('bn', bnMessages);
export const ca = () => factory('ca', caMessages);
export const ckb = () => factory('ckb', ckbMessages);
export const cs = () => factory('cs', csMessages);
export const da = () => factory('da', daMessages);
export const de = () => factory('de', deMessages);
export const el = () => factory('el', elMessages);
export const en = () => factory('en', enMessages);
export const eo = () => factory('eo', eoMessages);
export const es = () => factory('es', esMessages);
export const fa = () => factory('fa', faMessages);
export const fi = () => factory('fi', fiMessages);
export const fr = () => factory('fr', frMessages);
export const frCA = () => factory('fr-CA', frCAMessages);
export const gu = () => factory('gu', guMessages);
export const he = () => factory('he', heMessages);
export const hi = () => factory('hi', hiMessages);
export const hr = () => factory('hr', hrMessages);
export const hu = () => factory('hu', huMessages);
export const hy = () => factory('hy', hyMessages);
export const id = () => factory('id', idMessages);
export const is = () => factory('is', isMessages);
export const it = () => factory('it', itMessages);
export const ja = () => factory('ja', jaMessages);
export const ka = () => factory('ka', kaMessages);
export const kh = () => factory('kh', khMessages);
export const km = () => factory('km', kmMessages);
export const kn = () => factory('kn', knMessages);
export const ko = () => factory('ko', koMessages);
export const lt = () => factory('lt', ltMessages);
export const mk = () => factory('mk', mkMessages);
export const ms = () => factory('ms', msMessages);
export const ne = () => factory('ne', neMessages);
export const nl = () => factory('nl', nlMessages);
export const nn = () => factory('nn', nnMessages);
export const no = () => factory('no', noMessages);
export const ota = () => factory('ota', otaMessages);
export const pl = () => factory('pl', plMessages);
export const ps = () => factory('ps', psMessages);
export const pt = () => factory('pt', ptMessages);
export const ptBR = () => factory('pt-BR', ptBRMessages);
export const ro = () => factory('ro', roMessages);
export const ru = () => factory('ru', ruMessages);
export const sk = () => factory('sk', skMessages);
export const sl = () => factory('sl', slMessages);
export const sv = () => factory('sv', svMessages);
export const tg = () => factory('tg', tgMessages);
export const ta = () => factory('ta', taMessages);
export const th = () => factory('th', thMessages);
export const tk = () => factory('tk', tkMessages);
export const tr = () => factory('tr', trMessages);
export const ua = () => factory('ua', uaMessages);
export const uk = () => factory('uk', ukMessages);
export const ur = () => factory('ur', urMessages);
export const uz = () => factory('uz', uzMessages);
export const vi = () => factory('vi', viMessages);
export const yo = () => factory('yo', yoMessages);
export const zhCN = () => factory('zh-CN', zhCNMessages);
export const zhTW = () => factory('zh-TW', zhTWMessages);
