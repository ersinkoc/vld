import { testRegex } from './regexes';

export interface URLFormatOptions {
  hostname?: RegExp;
  normalize?: boolean;
  protocol?: RegExp;
}

export type UrlProblem = { note?: string; pattern?: string };
export type UrlParser = (input: string) => { value: string; problems?: UrlProblem[] };

// Keep the boolean predicate for callers that only test validity. Parsing also
// returns the value seen by subsequent checks and each failed constraint.
export function urlCheck({ hostname, protocol, normalize }: URLFormatOptions) {
  const parseUrl: UrlParser = (input) => {
    const trimmed = input.trim();
    if (!normalize && protocol?.source === /^https?$/.source && !/^https?:\/\//i.test(trimmed)) {
      return { value: input, problems: [{ note: 'Invalid URL format' }] };
    }
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { value: input, problems: [{}] };
    }
    const result: ReturnType<UrlParser> = {
      value: normalize ? parsed.href : trimmed.replace(/[\t\n\r]/g, ''),
    };
    if (hostname && !testRegex(hostname, parsed.hostname)) {
      result.problems = [{ note: 'Invalid hostname', pattern: hostname.source }];
    }
    if (protocol && !testRegex(protocol, parsed.protocol.slice(0, -1))) {
      (result.problems ??= []).push({ note: 'Invalid protocol', pattern: protocol.source });
    }
    return result;
  };
  return Object.assign((value: string) => !parseUrl(value).problems, { parseUrl });
}
