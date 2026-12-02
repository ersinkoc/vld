import {
  VldBase,
  type ParseResult,
  VLD_VALIDATOR_TYPES,
  type ValidatorType,
  ensureVldError,
  applyTypeError,
  type TypeErrorParam,
  type ErrorParam,
  type IssueMessageFn,
  checkMessage,
  messageFnOf,
  applyIssueMessage,
  abortOf,
  markAborted,
} from './base';
import { getMessages, localized, messageText, type Message } from '../locales/runtime';
import { VldError, createInvalidTypeIssue, getTypeName, type VldIssue } from '../errors-core';

/**
 * Type for date validation check functions
 */
type DateCheckFn = (value: Date) => boolean;

interface DateCheck {
  fn: DateCheckFn;
  message: Message;
  /** Message function of the check's error param, called per issue with the input. */
  messageFn?: IssueMessageFn | undefined;
  /** Zod `abort: true`: a failure stops the checks after this one. */
  abort?: boolean;
  /** Zod issue fields for a failed bound (too_small / too_big); default invalid_date. */
  issue?: (value: Date) => Partial<VldIssue>;
}

const tooSmall = (minimum: Date) => (): Partial<VldIssue> => ({
  code: 'too_small',
  origin: 'date',
  minimum: minimum.getTime(),
  inclusive: true,
});
const tooBig = (maximum: Date) => (): Partial<VldIssue> => ({
  code: 'too_big',
  origin: 'date',
  maximum: maximum.getTime(),
  inclusive: true,
});

/** Zod: a non-date (or an Invalid Date) is invalid_type, expected date. */
function dateTypeError(value: unknown, message: string, typeError?: TypeErrorParam): VldError {
  const received = value instanceof Date ? 'Invalid Date' : getTypeName(value);
  return new VldError([
    applyTypeError(createInvalidTypeIssue('date', received, message), typeError, value),
  ]);
}

interface DateJSONSchemaHints {
  readonly formatMinimum?: string;
  readonly formatMaximum?: string;
  readonly formatExclusiveMinimum?: string;
  readonly formatExclusiveMaximum?: string;
}

/**
 * Configuration for date validator
 */
interface DateValidatorConfig {
  readonly checks: ReadonlyArray<DateCheck>;
  readonly errorMessage: string | undefined;
  readonly validatorType?: ValidatorType;
  readonly jsonSchema: DateJSONSchemaHints | undefined;
  /** Factory-level error param (`v.date({ error })`): the invalid_type message. */
  readonly typeError?: TypeErrorParam | undefined;
}

/**
 * Immutable date validator with chainable methods
 */
export class VldDate extends VldBase<Date, Date> {
  private readonly config: DateValidatorConfig;
  private readonly _checks: ReadonlyArray<DateCheck>;
  private readonly _isSimple: boolean;

  /**
   * Protected constructor to allow extension while maintaining immutability
   */
  protected constructor(config?: Partial<DateValidatorConfig>) {
    super(config?.validatorType || VLD_VALIDATOR_TYPES.DATE);
    this.config = {
      checks: config?.checks || [],
      errorMessage: config?.errorMessage,
      jsonSchema: config?.jsonSchema,
      typeError: config?.typeError,
    };
    this._checks = this.config.checks;
    this._isSimple = this._checks.length === 0;
  }

  /**
   * Build a sibling validator with `config`, keeping the concrete subclass
   * (e.g. v.coerce.*) so every chain method preserves coercion.
   */
  protected derive(config: Partial<DateValidatorConfig>): this {
    return new (this.constructor as new (config: Partial<DateValidatorConfig>) => this)({
      typeError: this.config.typeError,
      ...config,
    });
  }

  get jsonSchema(): DateJSONSchemaHints | undefined {
    return this.config.jsonSchema;
  }

  get minDate(): Date | null {
    const raw = this.config.jsonSchema?.formatMinimum ?? (this.config.jsonSchema as any)?.minimum;
    return raw ? new Date(raw) : null;
  }

  get maxDate(): Date | null {
    const raw = this.config.jsonSchema?.formatMaximum ?? (this.config.jsonSchema as any)?.maximum;
    return raw ? new Date(raw) : null;
  }

  /**
   * Create a new date validator
   */
  static create(params?: TypeErrorParam): VldDate {
    return new VldDate(params === undefined ? undefined : { typeError: params });
  }

  /**
   * Parse and validate a date value
   */
  parse(value: unknown): Date {
    let date: Date;

    if (value instanceof Date) {
      date = value;
    } else {
      // Zod: only Date instances; use v.coerce.date() for string/number input.
      throw dateTypeError(
        value,
        this.config.errorMessage || getMessages().invalidDate,
        this.config.typeError
      );
    }

    // Check if the date is valid
    if (isNaN(date.getTime())) {
      throw dateTypeError(
        date,
        this.config.errorMessage || getMessages().invalidDate,
        this.config.typeError
      );
    }

    return this.parseValidDate(date);
  }

  /**
   * Parse a Date instance that has already passed the Date validity check.
   * @internal Used by object validators to avoid duplicate hot-path checks.
   */
  parseKnownDate(value: Date): Date {
    if (isNaN(value.getTime())) {
      throw dateTypeError(
        value,
        this.config.errorMessage || getMessages().invalidDate,
        this.config.typeError
      );
    }

    return this.parseValidDate(value);
  }

  private parseValidDate(date: Date): Date {
    if (this._isSimple) {
      return date;
    }

    // Apply all checks: every failing one reports (Zod) unless it asks to abort.
    let issues: VldIssue[] | null = null;
    for (const check of this._checks) {
      if (!check.fn(date)) {
        const issue = applyIssueMessage(
          {
            code: 'invalid_date',
            path: [],
            message: messageText(check.message),
            ...check.issue?.(date),
          },
          check.messageFn,
          date
        );
        (issues ??= []).push(issue);
        if (check.abort === true) {
          markAborted(issue);
          break;
        }
      }
    }
    if (issues !== null) throw new VldError(issues);

    return date;
  }

  /**
   * Safely parse and validate a date value
   */
  safeParse(value: unknown): ParseResult<Date> {
    if (value instanceof Date) {
      try {
        return { success: true, data: this.parseKnownDate(value) };
      } catch (error) {
        return { success: false, error: ensureVldError(error) };
      }
    }

    try {
      return { success: true, data: this.parse(value) };
    } catch (error) {
      return { success: false, error: ensureVldError(error) };
    }
  }

  /**
   * Create a new validator with minimum date constraint
   * BUG-NEW-009 FIX: Validate that min date is valid before creating validator
   */
  min(date: Date | string | number, message?: ErrorParam): VldDate {
    const minDate = date instanceof Date ? date : new Date(date);

    // Validate that minDate is valid
    if (isNaN(minDate.getTime())) {
      // eslint-disable-next-line @typescript-eslint/restrict-template-expressions -- Date and number bounds are formatted with their default toString(), as in 3.x
      throw new Error(`Invalid date provided to min(): ${date}`);
    }

    return this.derive({
      ...this.config,
      checks: [
        ...this.config.checks,
        {
          fn: (v: Date) => v >= minDate,
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          message: checkMessage(message, localized.dateMin(minDate), tooSmall(minDate)()),
          issue: tooSmall(minDate),
        },
      ],
      jsonSchema: { ...this.config.jsonSchema, formatMinimum: minDate.toISOString() },
    });
  }

  /**
   * Create a new validator with maximum date constraint
   * BUG-NEW-009 FIX: Validate that max date is valid before creating validator
   */
  max(date: Date | string | number, message?: ErrorParam): VldDate {
    const maxDate = date instanceof Date ? date : new Date(date);

    // Validate that maxDate is valid
    if (isNaN(maxDate.getTime())) {
      // eslint-disable-next-line @typescript-eslint/restrict-template-expressions -- Date and number bounds are formatted with their default toString(), as in 3.x
      throw new Error(`Invalid date provided to max(): ${date}`);
    }

    return this.derive({
      ...this.config,
      checks: [
        ...this.config.checks,
        {
          fn: (v: Date) => v <= maxDate,
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          message: checkMessage(message, localized.dateMax(maxDate), tooBig(maxDate)()),
          issue: tooBig(maxDate),
        },
      ],
      jsonSchema: { ...this.config.jsonSchema, formatMaximum: maxDate.toISOString() },
    });
  }

  /**
   * Create a new validator with a range constraint
   * BUG-NEW-019 FIX: Validate that min/max dates are valid before creating validator
   */
  between(min: Date | string | number, max: Date | string | number, message?: ErrorParam): VldDate {
    const minDate = min instanceof Date ? min : new Date(min);
    const maxDate = max instanceof Date ? max : new Date(max);

    // Validate that both dates are valid
    if (isNaN(minDate.getTime())) {
      // eslint-disable-next-line @typescript-eslint/restrict-template-expressions -- Date and number bounds are formatted with their default toString(), as in 3.x
      throw new Error(`Invalid min date provided to between(): ${min}`);
    }
    if (isNaN(maxDate.getTime())) {
      // eslint-disable-next-line @typescript-eslint/restrict-template-expressions -- Date and number bounds are formatted with their default toString(), as in 3.x
      throw new Error(`Invalid max date provided to between(): ${max}`);
    }

    return this.derive({
      ...this.config,
      checks: [
        ...this.config.checks,
        {
          fn: (v: Date) => v >= minDate && v <= maxDate,
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          message: checkMessage(
            message,
            `Date must be between ${minDate.toISOString()} and ${maxDate.toISOString()}`
          ),
          issue: (v: Date) => (v < minDate ? tooSmall(minDate)() : tooBig(maxDate)()),
        },
      ],
      jsonSchema: {
        ...this.config.jsonSchema,
        formatMinimum: minDate.toISOString(),
        formatMaximum: maxDate.toISOString(),
      },
    });
  }

  /**
   * Create a new validator that checks if date is in the past
   * "Now" is read at parse time (as dateV2 does): a schema built at startup
   * must not keep accepting dates that have since moved into the past/future.
   */
  past(message?: ErrorParam): VldDate {
    const referenceDate = new Date(); // JSON Schema hint only
    return this.derive({
      ...this.config,
      checks: [
        ...this.config.checks,
        {
          fn: (v: Date) => v.getTime() < Date.now(),
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          message: checkMessage(message, 'Date must be in the past'),
        },
      ],
      jsonSchema: {
        ...this.config.jsonSchema,
        formatExclusiveMaximum: referenceDate.toISOString(),
      },
    });
  }

  /**
   * Create a new validator that checks if date is in the future
   * "Now" is read at parse time (see past()).
   */
  future(message?: ErrorParam): VldDate {
    const referenceDate = new Date(); // JSON Schema hint only
    return this.derive({
      ...this.config,
      checks: [
        ...this.config.checks,
        {
          fn: (v: Date) => v.getTime() > Date.now(),
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          message: checkMessage(message, 'Date must be in the future'),
        },
      ],
      jsonSchema: {
        ...this.config.jsonSchema,
        formatExclusiveMinimum: referenceDate.toISOString(),
      },
    });
  }

  /**
   * Create a new validator that checks if date is today
   * "Today" is read at parse time (see past()).
   */
  today(message?: ErrorParam): VldDate {
    return this.derive({
      ...this.config,
      checks: [
        ...this.config.checks,
        {
          fn: (v: Date) => {
            const referenceDate = new Date();
            const refYear = referenceDate.getFullYear();
            const refMonth = referenceDate.getMonth();
            const refDate = referenceDate.getDate();
            return (
              v.getFullYear() === refYear && v.getMonth() === refMonth && v.getDate() === refDate
            );
          },
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          message: checkMessage(message, 'Date must be today'),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks if date is a weekday
   */
  weekday(message?: ErrorParam): VldDate {
    return this.derive({
      ...this.config,
      checks: [
        ...this.config.checks,
        {
          fn: (v: Date) => {
            const day = v.getDay();
            return day >= 1 && day <= 5;
          },
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          message: checkMessage(message, 'Date must be a weekday'),
        },
      ],
    });
  }

  /**
   * Create a new validator that checks if date is a weekend
   */
  weekend(message?: ErrorParam): VldDate {
    return this.derive({
      ...this.config,
      checks: [
        ...this.config.checks,
        {
          fn: (v: Date) => {
            const day = v.getDay();
            return day === 0 || day === 6;
          },
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          message: checkMessage(message, 'Date must be a weekend'),
        },
      ],
    });
  }

  /**
   * Create a new validator with strict greater than constraint
   * Zod 4 API parity - strictly greater than (not equal to)
   */
  gt(value: Date | number, message?: ErrorParam): VldDate {
    const compareDate = value instanceof Date ? value : new Date(value);
    return this.derive({
      ...this.config,
      checks: [
        ...this.config.checks,
        {
          fn: (v: Date) => v.getTime() > compareDate.getTime(),
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          message: checkMessage(message, `Date must be greater than ${compareDate.toISOString()}`),
        },
      ],
      jsonSchema: { ...this.config.jsonSchema, formatExclusiveMinimum: compareDate.toISOString() },
    });
  }

  /**
   * Create a new validator with strict less than constraint
   * Zod 4 API parity - strictly less than (not equal to)
   */
  lt(value: Date | number, message?: ErrorParam): VldDate {
    const compareDate = value instanceof Date ? value : new Date(value);
    return this.derive({
      ...this.config,
      checks: [
        ...this.config.checks,
        {
          fn: (v: Date) => v.getTime() < compareDate.getTime(),
          messageFn: messageFnOf(message),
          abort: abortOf(message),
          message: checkMessage(message, `Date must be less than ${compareDate.toISOString()}`),
        },
      ],
      jsonSchema: { ...this.config.jsonSchema, formatExclusiveMaximum: compareDate.toISOString() },
    });
  }
}
