/**
 * Regression tests for audit round 10 (findings F264-F266, unsafe keys): a
 * "__proto__" object property survives toJSONSchema() / fromJSONSchema(), and
 * a "__proto__" shape key only reads an own input key.
 */
import { describe, it, expect } from 'vitest';
import { v } from '../src';
import * as mini from '../src/mini';

const codes = (schema: { safeParse(input: unknown): any }, input: unknown): unknown => {
  const result = schema.safeParse(input);
  return result.success
    ? 'OK'
    : result.error.issues.map(
        (issue: { code: string; path: PropertyKey[] }) => `${issue.code}@${issue.path.join('.')}`
      );
};

/** A shape with an own "__proto__" key (an object literal would set the prototype). */
const protoShape = (field: unknown, extra: Record<string, unknown> = {}): any => {
  const shape: Record<string, unknown> = { ...extra };
  Object.defineProperty(shape, '__proto__', { value: field, enumerable: true });
  return shape;
};

describe('F264: toJSONSchema keeps a "__proto__" property', () => {
  it('lists the property definition next to its required entry', () => {
    const json = v.toJSONSchema(v.object(protoShape(v.string(), { n: v.number() }))) as any;
    expect(Object.keys(json.properties)).toEqual(['n', '__proto__']);
    expect(Object.getOwnPropertyDescriptor(json.properties, '__proto__')?.value).toEqual({
      type: 'string',
    });
    expect(Object.getPrototypeOf(json.properties)).toBe(Object.prototype);
    expect(json.required).toEqual(['n', '__proto__']);
  });
});

describe('F265: fromJSONSchema enforces a "__proto__" property', () => {
  const schema = v.fromJSONSchema(
    JSON.parse(
      '{"type":"object","properties":{"__proto__":{"type":"string"},"name":{"type":"string"}},"required":["__proto__","name"]}'
    )
  );

  it('rejects a missing or mistyped value', () => {
    expect(codes(schema, { name: 'a' })).toEqual(['invalid_type@__proto__']);
    expect(codes(schema, JSON.parse('{"name":"a","__proto__":5}'))).toEqual([
      'invalid_type@__proto__',
    ]);
  });

  it('accepts a valid value as an own key', () => {
    const data = schema.parse(JSON.parse('{"name":"a","__proto__":"x"}')) as object;
    expect(Object.getOwnPropertyDescriptor(data, '__proto__')?.value).toBe('x');
    expect(Object.getPrototypeOf(data)).toBe(Object.prototype);
  });
});

describe('F266: a "__proto__" shape key reads only an own input key', () => {
  it('accepts an input without an optional "__proto__" field', async () => {
    const schema = v.object(protoShape(v.number().optional(), { a: v.string() }));
    expect(codes(schema, { a: 'x' })).toBe('OK');
    expect(schema.parse({ a: 'x' })).toEqual({ a: 'x' });
    expect((await schema.safeParseAsync({ a: 'x' })).success).toBe(true);
    expect(codes(schema.passthrough(), { a: 'x' })).toBe('OK');
    expect(codes(mini.object(protoShape(mini.optional(mini.number()))), {})).toBe('OK');
  });

  it('fills a default and still validates an own value', () => {
    const schema = v.object(protoShape(v.number().default(5)));
    const data = schema.parse({}) as object;
    expect(Object.getOwnPropertyDescriptor(data, '__proto__')?.value).toBe(5);
    expect(codes(schema, JSON.parse('{"__proto__":"s"}'))).toEqual(['invalid_type@__proto__']);
  });

  it('encodes without reading Object.prototype or replacing the prototype', async () => {
    const schema = v.object(protoShape(v.number().optional(), { a: v.string() }));
    expect(schema.encode({ a: 'x' })).toEqual({ a: 'x' });
    const encoded = (await schema.encodeAsync(JSON.parse('{"a":"x","__proto__":3}'))) as object;
    expect(Object.getPrototypeOf(encoded)).toBe(Object.prototype);
    expect(Object.getOwnPropertyDescriptor(encoded, '__proto__')?.value).toBe(3);
  });
});
