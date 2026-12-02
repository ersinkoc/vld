import { describe, it, expect } from 'vitest';
import {
  VldError,
  type VldIssue,
  treeifyError,
  prettifyError,
  prettifyErrorColored,
  prettifyErrorPlain,
  flattenError,
  createIssue,
  getValueType,
} from '../src/errors';

describe('Error Formatting Tests', () => {
  describe('VldError', () => {
    it('should create error with single issue', () => {
      const issue: VldIssue = {
        code: 'invalid_type',
        path: ['username'],
        message: 'Invalid input: expected string, received number',
        expected: 'string',
        received: 'number',
      };

      const error = new VldError([issue]);

      expect(error.name).toBe('ZodError');
      expect(error.issues).toHaveLength(1);
      expect(error.firstError).toBe(issue);
      expect(error.formattedErrors).toEqual(['Invalid input: expected string, received number']);
    });

    it('should create error with multiple issues', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['username'],
          message: 'Invalid input: expected string, received number',
        },
        {
          code: 'unrecognized_keys',
          path: [],
          message: 'Unrecognized key: "extraKey"',
          keys: ['extraKey'],
        },
      ];

      const error = new VldError(issues);

      expect(error.issues).toHaveLength(2);
      expect(error.message).toContain(issues[0]!.message);
      expect(error.issues).toHaveLength(2);
      expect(error.formattedErrors).toHaveLength(2);
    });

    it('should work in runtimes without Error.captureStackTrace', () => {
      const originalCaptureStackTrace = Error.captureStackTrace;
      Error.captureStackTrace = undefined as unknown as typeof Error.captureStackTrace;

      try {
        const error = new VldError([{ code: 'custom', path: [], message: 'No stack helper' }]);
        expect(error.issues[0] && error.issues[0].message).toBe('No stack helper');
        expect(error.name).toBe('ZodError');
      } finally {
        Error.captureStackTrace = originalCaptureStackTrace;
      }
    });

    it('should support isEmpty, addIssue, addIssues, format, and flatten', () => {
      const emptyErr = new VldError([]);
      expect(emptyErr.isEmpty).toBe(true);

      const err = new VldError([{ code: 'custom', path: [], message: 'Root error' }]);
      expect(err.isEmpty).toBe(false);
      expect(err.errors).toHaveLength(1);

      err.addIssue({ code: 'custom', path: ['nested', 'field'], message: 'Nested error' });
      err.addIssue({ code: 'custom', path: ['nested', 'field2'], message: 'Nested error 2' });
      expect(err.issues).toHaveLength(3);

      err.addIssues([{ code: 'custom', path: ['other'], message: 'Other error' }]);
      err.addIssues();
      expect(err.issues).toHaveLength(4);

      const formatted = err.format();
      expect(formatted['_errors']).toContain('Root error');
      expect(formatted['nested']['field']['_errors']).toContain('Nested error');
      expect(formatted['nested']['field2']['_errors']).toContain('Nested error 2');

      const flat = err.flatten();
      expect(flat.formErrors).toContain('Root error');
      expect(flat.fieldErrors['nested']).toBeDefined();

      const customFlat = err.flatten((issue) => issue.message.toUpperCase());
      expect(customFlat.formErrors).toContain('ROOT ERROR');
      expect(customFlat.fieldErrors['nested']).toContain('NESTED ERROR');
    });
  });

  describe('treeifyError', () => {
    it('should convert flat errors to tree structure', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['username'],
          message: 'Invalid input: expected string, received number',
        },
        {
          code: 'invalid_type',
          path: ['favoriteNumbers', 1],
          message: 'Invalid input: expected number, received string',
        },
        {
          code: 'unrecognized_keys',
          path: [],
          message: 'Unrecognized key: "extraKey"',
        },
      ];

      const error = new VldError(issues);
      const tree = treeifyError(error);

      expect(tree.errors).toEqual(['Unrecognized key: "extraKey"']);
      expect(tree.properties?.['username']?.errors).toEqual([
        'Invalid input: expected string, received number',
      ]);
      expect(tree.properties?.['favoriteNumbers']?.items?.[1]?.errors).toEqual([
        'Invalid input: expected number, received string',
      ]);
    });

    it('should handle nested object paths', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['user', 'profile', 'name'],
          message: 'Name is required',
        },
      ];

      const error = new VldError(issues);
      const tree = treeifyError(error);

      expect(
        tree.properties?.['user']?.properties?.['profile']?.properties?.['name']?.errors
      ).toEqual(['Name is required']);
    });

    it('should reuse existing array item nodes for sibling nested errors', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['items', 0, 'name'],
          message: 'Invalid name',
        },
        {
          code: 'invalid_type',
          path: ['items', 0, 'age'],
          message: 'Invalid age',
        },
      ];

      const tree = treeifyError(new VldError(issues));
      const item = tree.properties?.['items']?.items?.[0];

      expect(item?.properties?.['name']?.errors).toEqual(['Invalid name']);
      expect(item?.properties?.['age']?.errors).toEqual(['Invalid age']);
    });

    it('routes non-string path segments into the items branch (Zod)', () => {
      const tree = treeifyError(
        new VldError([
          {
            code: 'custom',
            path: [true as unknown as string],
            message: 'Defensive path segment',
          },
        ])
      );

      // Zod: every non-string segment lands in items (a boolean keys the
      // array object, so the JSON form shows an empty items array).
      expect(JSON.parse(JSON.stringify(tree))).toEqual({ errors: [], items: [] });
      expect(Reflect.ownKeys(tree.items as unknown as object).length).toBeGreaterThan(0);
    });
  });

  describe('prettifyError', () => {
    it('should format errors with paths nicely', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['username'],
          message: 'Invalid input: expected string, received number',
        },
        {
          code: 'invalid_type',
          path: ['favoriteNumbers', 1],
          message: 'Invalid input: expected number, received string',
        },
        {
          code: 'unrecognized_keys',
          path: [],
          message: 'Unrecognized key: "extraKey"',
        },
      ];

      const error = new VldError(issues);
      const pretty = prettifyError(error, { colored: false });

      expect(pretty).toContain('✖ Invalid input: expected string, received number');
      expect(pretty).toContain('→ at username');
      expect(pretty).toContain('✖ Invalid input: expected number, received string');
      expect(pretty).toContain('→ at favoriteNumbers[1]');
      expect(pretty).toContain('✖ Unrecognized key: "extraKey"');
    });

    it('should handle complex nested paths', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['users', 0, 'profile', 'settings', 'theme'],
          message: 'Invalid theme value',
        },
      ];

      const error = new VldError(issues);
      const pretty = prettifyError(error, { colored: false });

      expect(pretty).toContain('✖ Invalid theme value');
      expect(pretty).toContain('→ at users[0].profile.settings.theme');
    });

    it('should format colored numeric paths and details', () => {
      const error = new VldError([
        {
          code: 'invalid_type',
          path: ['items', 0],
          message: 'Invalid item',
          expected: 'string',
          received: 'number',
        },
      ]);

      const pretty = prettifyError(error, { colored: true, includeDetails: true });

      expect(pretty).toContain('Invalid item');
      expect(pretty).toContain('[0]');
      expect(pretty).toContain('expected: ');
      expect(pretty).toContain('string');
      expect(pretty).toContain('received: ');
      expect(pretty).toContain('number');
    });
  });

  describe('flattenError', () => {
    it('should separate form and field errors', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['username'],
          message: 'Invalid username',
        },
        {
          code: 'invalid_type',
          path: ['email'],
          message: 'Invalid email',
        },
        {
          code: 'unrecognized_keys',
          path: [],
          message: 'Unrecognized key: "extraKey"',
        },
      ];

      const error = new VldError(issues);
      const flattened = flattenError(error);

      expect(flattened.formErrors).toEqual(['Unrecognized key: "extraKey"']);
      expect(flattened.fieldErrors['username']).toEqual(['Invalid username']);
      expect(flattened.fieldErrors['email']).toEqual(['Invalid email']);
    });

    it('should handle nested field paths', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['user', 'name'],
          message: 'Name is required',
        },
        {
          code: 'invalid_type',
          path: ['user', 'email'],
          message: 'Email is invalid',
        },
      ];

      const error = new VldError(issues);
      const flattened = flattenError(error);

      expect(flattened.fieldErrors['user']).toEqual(['Name is required', 'Email is invalid']);
    });
  });

  describe('createIssue', () => {
    it('should create issue with all properties', () => {
      const issue = createIssue('invalid_type', ['username'], 'Invalid type', {
        expected: 'string',
        received: 'number',
      });

      expect(issue.code).toBe('invalid_type');
      expect(issue.path).toEqual(['username']);
      expect(issue.message).toBe('Invalid type');
      expect(issue.expected).toBe('string');
      expect(issue.received).toBe('number');
    });
  });

  describe('Edge Cases', () => {
    it('should handle single error message', () => {
      const issue: VldIssue = {
        code: 'invalid_type',
        path: [],
        message: 'Single error',
      };

      const error = new VldError([issue]);
      expect(error.issues[0] && error.issues[0].message).toBe('Single error');
    });

    it('should handle empty arrays in tree structure', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['items', 0],
          message: 'Invalid item',
        },
      ];

      const error = new VldError(issues);
      const tree = treeifyError(error);

      expect(tree.properties?.['items']?.items?.[0]?.errors).toEqual(['Invalid item']);
    });

    it('should handle deep nested array paths', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['items', 0, 1, 2],
          message: 'Deep nested error',
        },
      ];

      const error = new VldError(issues);
      const tree = treeifyError(error);

      expect(tree.properties?.['items']?.items?.[0]?.items?.[1]?.items?.[2]?.errors).toEqual([
        'Deep nested error',
      ]);
    });

    it('should handle mixed path types', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['data', 0, 'name'],
          message: 'Invalid name',
        },
      ];

      const error = new VldError(issues);
      const pretty = prettifyError(error, { colored: false });

      expect(pretty).toContain('→ at data[0].name');
    });

    it('should handle no-path errors in prettify', () => {
      const issues: VldIssue[] = [
        {
          code: 'unrecognized_keys',
          path: [],
          message: 'Unrecognized key',
        },
      ];

      const error = new VldError(issues);
      const pretty = prettifyError(error, { colored: false });

      expect(pretty).toBe('✖ Unrecognized key');
      expect(pretty).not.toContain('→ at');
    });
  });

  describe('getValueType', () => {
    it('should identify basic types correctly', () => {
      expect(getValueType(null)).toBe('null');
      expect(getValueType(undefined)).toBe('undefined');
      expect(getValueType([])).toBe('array');
      expect(getValueType(new Date())).toBe('date');
      expect(getValueType('string')).toBe('string');
      expect(getValueType(123)).toBe('number');
      expect(getValueType(true)).toBe('boolean');
      expect(getValueType({})).toBe('object');
      expect(getValueType(() => {})).toBe('function');
    });
  });

  describe('VldError JSON serialization', () => {
    it('should convert error to JSON representation', () => {
      const issue: VldIssue = {
        code: 'invalid_type',
        path: ['username'],
        message: 'Invalid input',
        expected: 'string',
        received: 'number',
        keys: ['extraKey'],
        minimum: 5,
        maximum: 10,
        exact: 8,
        inclusive: true,
      };

      const error = new VldError([
        issue,
        {
          code: 'custom',
          path: [],
          message: 'Plain issue',
        },
      ]);
      const json = error.toJSON();

      expect(json.name).toBe('ZodError');
      expect(json.code).toBe('VLD_VALIDATION_ERROR');
      expect(json.issues).toHaveLength(2);
      const serializedIssue = json.issues[0]!;
      expect(serializedIssue.code).toBe('invalid_type');
      expect(serializedIssue.path).toEqual(['username']);
      expect(serializedIssue.expected).toBe('string');
      expect(serializedIssue.received).toBe('number');
      expect(serializedIssue.keys).toEqual(['extraKey']);
      expect(serializedIssue.minimum).toBe(5);
      expect(serializedIssue.maximum).toBe(10);
      expect(serializedIssue.exact).toBe(8);
      expect(serializedIssue.inclusive).toBe(true);
      expect(json.issues[1]).toEqual({
        code: 'custom',
        path: [],
        message: 'Plain issue',
      });
    });

    it('should create VldError from JSON representation', () => {
      const json = {
        name: 'VldError',
        message: 'Validation error',
        code: 'VLD_VALIDATION_ERROR',
        issues: [
          {
            code: 'invalid_type',
            path: ['email'],
            message: 'Invalid email',
            expected: 'email',
            received: 'text',
            keys: ['extraKey'],
            minimum: 5,
            maximum: 10,
            exact: 8,
            inclusive: false,
          },
          {
            code: 'custom',
            path: [],
            message: 'Plain issue',
          },
        ],
      };

      const error = VldError.fromJSON(json);

      expect(error).toBeInstanceOf(VldError);
      expect(error.issues).toHaveLength(2);
      const restoredIssue = error.issues[0]!;
      expect(restoredIssue.code).toBe('invalid_type');
      expect(restoredIssue.path).toEqual(['email']);
      expect(restoredIssue.keys).toEqual(['extraKey']);
      expect(restoredIssue.minimum).toBe(5);
      expect(restoredIssue.maximum).toBe(10);
      expect(restoredIssue.exact).toBe(8);
      expect(restoredIssue.inclusive).toBe(false);
      expect(error.issues[1]).toEqual({
        code: 'custom',
        path: [],
        message: 'Plain issue',
      });
    });

    it('should check if value is VldError', () => {
      const error = new VldError([{ code: 'invalid_type', path: [], message: 'test' }]);
      const notError = new Error('regular error');
      const notAnError = { issues: [] };

      expect(VldError.isVldError(error)).toBe(true);
      expect(VldError.isVldError(notError)).toBe(false);
      expect(VldError.isVldError(notAnError)).toBe(false);
      expect(VldError.isVldError(null)).toBe(false);
      expect(VldError.isVldError(undefined)).toBe(false);
    });
  });

  describe('prettifyError options', () => {
    it('should include error code when includeCode is true', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['username'],
          message: 'Invalid input',
        },
      ];

      const error = new VldError(issues);
      const pretty = prettifyError(error, { colored: false, includeCode: true });

      expect(pretty).toContain('[invalid_type]');
    });

    it('should include details when includeDetails is true', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['username'],
          message: 'Invalid input',
          expected: 'string',
          received: 'number',
        },
      ];

      const error = new VldError(issues);
      const pretty = prettifyError(error, { colored: false, includeDetails: true });

      expect(pretty).toContain('expected: string');
      expect(pretty).toContain('received: number');
    });

    it('should include only expected when received is missing', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: [],
          message: 'Invalid input',
          expected: 'string',
        },
      ];

      const error = new VldError(issues);
      const pretty = prettifyError(error, { colored: false, includeDetails: true });

      expect(pretty).toContain('expected: string');
      expect(pretty).not.toContain('received:');
    });

    it('should include only received when expected is missing', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: [],
          message: 'Invalid input',
          received: 'number',
        },
      ];

      const error = new VldError(issues);
      const pretty = prettifyError(error, { colored: false, includeDetails: true });

      expect(pretty).toContain('received: number');
      expect(pretty).not.toContain('expected:');
    });
  });

  describe('prettifyErrorColored and prettifyErrorPlain', () => {
    it('prettifyErrorColored should format with colors', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['username'],
          message: 'Invalid input',
        },
      ];

      const error = new VldError(issues);
      const pretty = prettifyErrorColored(error);

      // Should contain ANSI codes (colored output)
      expect(pretty).toContain('Invalid input');
      expect(pretty.length).toBeGreaterThan('Invalid input'.length);
    });

    it('prettifyErrorPlain should format without colors', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: ['username'],
          message: 'Invalid input',
        },
      ];

      const error = new VldError(issues);
      const pretty = prettifyErrorPlain(error);

      expect(pretty).toContain('✖ Invalid input');
      expect(pretty).toContain('→ at username');
    });

    it('prettifyErrorColored should accept other options', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: [],
          message: 'Test error',
        },
      ];

      const error = new VldError(issues);
      const pretty = prettifyErrorColored(error, { includeCode: true });

      expect(pretty).toContain('[invalid_type]');
    });

    it('prettifyErrorPlain should accept other options', () => {
      const issues: VldIssue[] = [
        {
          code: 'invalid_type',
          path: [],
          message: 'Test error',
          expected: 'string',
        },
      ];

      const error = new VldError(issues);
      const pretty = prettifyErrorPlain(error, { includeDetails: true });

      expect(pretty).toContain('expected: string');
    });
  });
});
