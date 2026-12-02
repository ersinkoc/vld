import {
  VldBase,
  type ParseResult,
  VLD_VALIDATOR_TYPES,
  type ErrorParam,
  type ErrorMapIssue,
  type IssueMessageFn,
  resolveErrorMessage,
  messageFnOf,
  applyIssueMessage,
} from './base';
import { getMessages } from '../locales/runtime';
import { VldError } from '../errors-core';

/** A check method's error param as its message, or undefined for the locale default. */
function fileCheckMessage(
  message: ErrorParam | undefined,
  issue: ErrorMapIssue
): string | undefined {
  return message === undefined ? undefined : resolveErrorMessage(message, '', issue) || undefined;
}

/**
 * File validation check types
 */
type FileCheck =
  | {
      type: 'min';
      value: number;
      message: string | undefined;
      messageFn?: IssueMessageFn | undefined;
    }
  | {
      type: 'max';
      value: number;
      message: string | undefined;
      messageFn?: IssueMessageFn | undefined;
    }
  | {
      type: 'mime';
      value: string[];
      message: string | undefined;
      messageFn?: IssueMessageFn | undefined;
    };

function createFileError(message: string): VldError {
  return new VldError([{ code: 'invalid_type', path: [], expected: 'file', message }]);
}

/**
 * File representation for validation
 * In browsers: File object
 * In Node.js: Object with size and type properties
 */
export type VldFileValue = File | { size: number; type: string; name?: string };

/**
 * Immutable file validator for file uploads
 * Supports size and MIME type validation
 */
export class VldFile extends VldBase<unknown, VldFileValue> {
  private constructor(private readonly checks: readonly FileCheck[] = []) {
    super(VLD_VALIDATOR_TYPES.FILE);
  }

  /**
   * Create a new file validator
   */
  static create(): VldFile {
    return new VldFile();
  }

  private isFileLike(value: unknown): value is VldFileValue {
    if (typeof value !== 'object' || value === null) {
      return false;
    }

    if (typeof File !== 'undefined' && value instanceof File) {
      return true;
    }

    // A file-like object needs a real, non-negative size: NaN or non-number
    // sizes would make every min/max comparison false and bypass the limits.
    const { size, type } = value as { size?: unknown; type?: unknown };
    return (
      typeof size === 'number' && Number.isFinite(size) && size >= 0 && typeof type === 'string'
    );
  }

  /**
   * Parse and validate a file value
   */
  parse(value: unknown): VldFileValue {
    if (this.isFileLike(value)) {
      return this.parseKnownFile(value);
    }

    if (typeof File === 'undefined') {
      throw new Error(
        getMessages().fileNotSupported || 'File API not supported in this environment'
      );
    }

    throw new Error(getMessages().invalidFile || 'Expected a File object');
  }

  /**
   * Parse a value that has already passed the file-like type guard.
   * @internal Used by object validators to avoid duplicate hot-path checks.
   */
  parseKnownFile(value: VldFileValue): VldFileValue {
    return this.runChecks(value);
  }

  /**
   * Run all validation checks on the file
   */
  private runChecks(file: VldFileValue): VldFileValue {
    const msgs = getMessages();

    for (const check of this.checks) {
      switch (check.type) {
        case 'min':
          if (file.size < check.value) {
            throw new VldError([
              applyIssueMessage(
                {
                  code: 'too_small',
                  path: [],
                  origin: 'file',
                  minimum: check.value,
                  inclusive: true,
                  message:
                    check.message ||
                    msgs.fileMinSize?.(check.value) ||
                    `File size must be at least ${check.value} bytes`,
                },
                check.messageFn,
                file
              ),
            ]);
          }
          break;

        case 'max':
          if (file.size > check.value) {
            throw new VldError([
              applyIssueMessage(
                {
                  code: 'too_big',
                  path: [],
                  origin: 'file',
                  maximum: check.value,
                  inclusive: true,
                  message:
                    check.message ||
                    msgs.fileMaxSize?.(check.value) ||
                    `File size must not exceed ${check.value} bytes`,
                },
                check.messageFn,
                file
              ),
            ]);
          }
          break;

        case 'mime':
          if (!check.value.includes(file.type)) {
            throw new VldError([
              applyIssueMessage(
                {
                  code: 'invalid_value',
                  path: [],
                  values: [...check.value],
                  message:
                    check.message ||
                    msgs.fileMimeType?.(check.value) ||
                    `Invalid file type. Expected: ${check.value.join(', ')}`,
                },
                check.messageFn,
                file
              ),
            ]);
          }
          break;
      }
    }

    return file;
  }

  /**
   * Safely parse and validate a file value
   */
  safeParse(value: unknown): ParseResult<VldFileValue> {
    try {
      return { success: true, data: this.parse(value) };
    } catch (error) {
      return {
        success: false,
        error: error instanceof VldError ? error : createFileError((error as Error).message),
      };
    }
  }

  /**
   * Set minimum file size in bytes
   */
  min(bytes: number, message?: ErrorParam): VldFile {
    return new VldFile([
      ...this.checks,
      {
        type: 'min',
        value: bytes,
        message: fileCheckMessage(message, {
          code: 'too_small',
          origin: 'file',
          minimum: bytes,
          inclusive: true,
        }),
        messageFn: messageFnOf(message),
      },
    ]);
  }

  /**
   * Set maximum file size in bytes
   */
  max(bytes: number, message?: ErrorParam): VldFile {
    return new VldFile([
      ...this.checks,
      {
        type: 'max',
        value: bytes,
        message: fileCheckMessage(message, {
          code: 'too_big',
          origin: 'file',
          maximum: bytes,
          inclusive: true,
        }),
        messageFn: messageFnOf(message),
      },
    ]);
  }

  /**
   * Set allowed MIME types
   */
  mime(types: string | string[], message?: ErrorParam): VldFile {
    const typeArray = Array.isArray(types) ? types : [types];
    return new VldFile([
      ...this.checks,
      {
        type: 'mime',
        value: typeArray,
        message: fileCheckMessage(message, { code: 'invalid_value', values: [...typeArray] }),
        messageFn: messageFnOf(message),
      },
    ]);
  }

  /**
   * Set both minimum and maximum file size
   */
  size(min: number, max: number, message?: ErrorParam): VldFile {
    return this.min(min, message).max(max, message);
  }
}

/**
 * Helper function to create file validators
 * Usage: v.file().min(1024).max(10485760).mime(['image/jpeg', 'image/png'])
 */
export function file(): VldFile {
  return VldFile.create();
}
