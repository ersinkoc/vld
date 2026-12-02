/**
 * VLD CLI - Validate Command
 *
 * Validate JSON data against a VLD schema file.
 */

import * as fs from 'fs';
import * as path from 'path';
import { pathToFileURL } from 'url';
import { pigment } from '../../pigment';
import { prettifyError, prettifyErrorColored } from '../../errors';
import type { CliCommand } from '../index';

function assertWithinCwd(absolutePath: string, label: string, original: string): void {
  // path.relative copes with a root cwd ("/" or "C:\" already end in a separator),
  // case-insensitive file systems and a sibling that merely shares the cwd prefix.
  const relative = path.relative(process.cwd(), absolutePath);
  if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
    throw new Error(`${label} path escapes allowed directory: ${original}`);
  }
}

/**
 * Validate command
 */
export const validateCommand: CliCommand = {
  name: 'validate',
  description: 'Validate JSON data against a VLD schema',
  aliases: ['v'],
  arguments: [
    {
      name: 'schema',
      description: 'Path to schema file (.ts or .js)',
      required: true,
    },
    {
      name: 'data',
      description: 'Path to JSON data file or JSON string',
      required: true,
    },
  ],
  options: [
    {
      name: 'strict',
      short: 's',
      description: 'Enable strict mode (no extra keys)',
      type: 'boolean',
      default: false,
    },
    {
      name: 'quiet',
      short: 'q',
      description: 'Only output errors',
      type: 'boolean',
      default: false,
    },
    {
      name: 'json',
      short: 'j',
      description: 'Output as JSON',
      type: 'boolean',
      default: false,
    },
    {
      name: 'no-color',
      description: 'Disable colored output',
      type: 'boolean',
      default: false,
    },
  ],
  action: async (args, options) => {
    const schemaPath = args['schema'] as string;
    const dataArg = args['data'] as string;
    const strict = options['strict'] as boolean;
    const quiet = options['quiet'] as boolean;
    const json = options['json'] as boolean;
    const noColor = options['no-color'] as boolean;

    // Load schema
    let schema: {
      parse: (value: unknown) => unknown;
      safeParse: (value: unknown) => { success: boolean; data?: unknown; error?: Error };
    };

    try {
      const absoluteSchemaPath = path.resolve(process.cwd(), schemaPath);

      // Security: Ensure resolved path is within allowed directories
      assertWithinCwd(absoluteSchemaPath, 'Schema', schemaPath);

      if (!fs.existsSync(absoluteSchemaPath)) {
        throw new Error(`Schema file not found: ${schemaPath}`);
      }

      // Dynamic import for ESM/CJS compatibility. The ESM loader only accepts
      // file: URLs for absolute paths (a Windows "D:\..." path is rejected).
      const schemaModule = await import(pathToFileURL(absoluteSchemaPath).href);
      // For a CommonJS module the ESM `default` is the whole `exports` object, so a
      // validator may sit one level down (exports.default / exports.schema): take the
      // first candidate that actually is a validator.
      const isSchema = (candidate: unknown): candidate is typeof schema =>
        candidate !== null &&
        candidate !== undefined &&
        typeof (candidate as { parse?: unknown }).parse === 'function';
      const found = [
        schemaModule.default,
        schemaModule.default?.default,
        schemaModule.schema,
        schemaModule.default?.schema,
        schemaModule,
      ].find(isSchema);

      if (!found) {
        throw new Error('Schema must export a VLD validator with parse() method');
      }
      schema = found;

      // --strict: reject unknown keys (object schemas expose .strict()).
      if (strict) {
        const strictFn = (schema as { strict?: () => typeof schema }).strict;
        if (typeof strictFn !== 'function') {
          throw new Error('--strict requires an object schema');
        }
        schema = strictFn.call(schema);
      }
    } catch (error) {
      if (json) {
        console.log(JSON.stringify({ success: false, error: (error as Error).message }));
      } else {
        console.error(pigment.red('Schema Error:'), (error as Error).message);
      }
      process.exitCode = 1;
      return;
    }

    // Load data
    let data: unknown;

    try {
      // Check if it's a file path or JSON string
      const trimmed = dataArg.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        data = JSON.parse(trimmed);
      } else {
        const absoluteDataPath = path.resolve(process.cwd(), dataArg);

        // Security: Ensure resolved path is within allowed directories
        assertWithinCwd(absoluteDataPath, 'Data', dataArg);

        if (fs.existsSync(absoluteDataPath)) {
          data = JSON.parse(fs.readFileSync(absoluteDataPath, 'utf-8'));
        } else {
          // Not a file: any other JSON literal (null, 42, "text", true).
          try {
            data = JSON.parse(trimmed);
          } catch {
            throw new Error(`Data file not found: ${dataArg}`);
          }
        }
      }
    } catch (error) {
      if (json) {
        console.log(JSON.stringify({ success: false, error: (error as Error).message }));
      } else {
        console.error(pigment.red('Data Error:'), (error as Error).message);
      }
      process.exitCode = 1;
      return;
    }

    // Validate
    const result = schema.safeParse(data);

    if (json) {
      if (result.success) {
        console.log(JSON.stringify({ success: true, data: result.data }));
      } else {
        const err = result.error as { message?: string; issues?: unknown[] } | undefined;
        const errorJson = {
          success: false,
          error: err?.message,
          issues: err?.issues,
        };
        console.log(JSON.stringify(errorJson));
        process.exitCode = 1;
      }
    } else {
      if (result.success) {
        if (!quiet) {
          console.log(pigment.green('Validation passed'));
          console.log('');
          console.log(pigment.dim('Data:'));
          console.log(JSON.stringify(result.data, null, 2));
        }
      } else {
        console.error(pigment.red('Validation failed'));
        console.error('');

        // Check if it's a VldError with issues
        if (result.error && 'issues' in result.error) {
          const formatted = noColor
            ? prettifyError(result.error as Parameters<typeof prettifyError>[0], { colored: false })
            : prettifyErrorColored(result.error as Parameters<typeof prettifyErrorColored>[0]);
          console.error(formatted);
        } else {
          console.error(result.error?.message || 'Unknown error');
        }

        process.exitCode = 1;
      }
    }
  },
};
