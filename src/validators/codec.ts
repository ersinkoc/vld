import { VldBase, type ParseResult, VLD_VALIDATOR_TYPES } from './base';
import { VldError, createIssue } from '../errors';
import { getMessages } from '../locales/runtime';

/**
 * Codec transform functions for bidirectional transformations
 */
export interface CodecTransform<TInput, TOutput> {
  decode: (value: TInput) => TOutput | Promise<TOutput>;
  encode: (value: TOutput) => TInput | Promise<TInput>;
}

/**
 * Codec validator for bidirectional transformations
 * Enables converting between different data representations
 */
export class VldCodec<TInput, TOutput> extends VldBase<TInput, TOutput> {
  private readonly inputValidator: VldBase<unknown, TInput>;
  private readonly outputValidator: VldBase<unknown, TOutput>;
  private readonly codecTransform: CodecTransform<TInput, TOutput>;

  constructor(
    inputValidator: VldBase<unknown, TInput>,
    outputValidator: VldBase<unknown, TOutput>,
    codecTransform: CodecTransform<TInput, TOutput>
  ) {
    super(VLD_VALIDATOR_TYPES.CODEC);
    this.inputValidator = inputValidator;
    this.outputValidator = outputValidator;
    this.codecTransform = codecTransform;
  }

  /** Zod: the input side of the codec pipe. */
  get in(): VldBase<unknown, TInput> {
    return this.inputValidator;
  }

  /** Zod: the output side of the codec pipe. */
  get out(): VldBase<unknown, TOutput> {
    return this.outputValidator;
  }

  /**
   * Parse (decode) a value from input to output format
   */
  parse(value: unknown): TOutput {
    const result = this.safeParse(value);
    if (!result.success) {
      throw result.error;
    }
    return result.data;
  }

  /**
   * Safely parse (decode) a value from input to output format
   */
  safeParse(value: unknown): ParseResult<TOutput> {
    // First validate the input
    const inputResult = this.inputValidator.safeParse(value);
    if (!inputResult.success) {
      return { success: false, error: inputResult.error };
    }

    try {
      // Then decode to output
      const decoded = this.codecTransform.decode(inputResult.data);

      // Handle async decode
      if (decoded instanceof Promise) {
        // The promise is abandoned here; keep its rejection from going unhandled.
        decoded.catch(() => undefined);
        throw new VldError([createIssue('custom', [], getMessages().codecAsyncNotSupported)]);
      }

      // Validate the decoded output
      return this.outputValidator.safeParse(decoded);
    } catch (error) {
      if (error instanceof VldError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new VldError([createIssue('custom', [], getMessages().codecDecodeFailed)]),
      };
    }
  }

  /**
   * Create a new codec with input and output directions swapped.
   */
  invert(): VldCodec<TOutput, TInput> {
    return new VldCodec(this.outputValidator, this.inputValidator, {
      decode: this.codecTransform.encode,
      encode: this.codecTransform.decode,
    });
  }

  /**
   * Encode a value from output back to input format
   */
  override encode(value: unknown): TInput {
    const result = this.safeEncode(value);
    if (!result.success) {
      throw result.error;
    }
    return result.data;
  }

  /**
   * Safely encode a value from output back to input format
   */
  override safeEncode(value: unknown): ParseResult<TInput> {
    // First validate the output
    const outputResult = this.outputValidator.safeParse(value);
    if (!outputResult.success) {
      return { success: false, error: outputResult.error };
    }

    try {
      // Then encode to input
      const encoded = this.codecTransform.encode(outputResult.data);

      // Handle async encode
      if (encoded instanceof Promise) {
        encoded.catch(() => undefined);
        throw new VldError([createIssue('custom', [], getMessages().codecAsyncNotSupported)]);
      }

      // Validate the encoded input
      return this.inputValidator.safeParse(encoded);
    } catch (error) {
      if (error instanceof VldError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new VldError([createIssue('custom', [], getMessages().codecEncodeFailed)]),
      };
    }
  }

  /**
   * Async version of parse (decode)
   */
  override async parseAsync(value: unknown): Promise<TOutput> {
    const result = await this.safeParseAsync(value);
    if (!result.success) {
      throw result.error;
    }
    return result.data;
  }

  /**
   * Async version of safeParse (decode)
   */
  override async safeParseAsync(value: unknown): Promise<ParseResult<TOutput>> {
    // First validate the input (async, so async refinements inside work)
    const inputResult = await this.inputValidator.safeParseAsync(value);
    if (!inputResult.success) {
      return { success: false, error: inputResult.error };
    }

    try {
      // Then decode to output (supports async)
      const decoded = await this.codecTransform.decode(inputResult.data);

      // Validate the decoded output
      return await this.outputValidator.safeParseAsync(decoded);
    } catch (error) {
      if (error instanceof VldError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new VldError([createIssue('custom', [], getMessages().codecDecodeFailed)]),
      };
    }
  }

  /**
   * Async version of encode
   */
  override async encodeAsync(value: unknown): Promise<TInput> {
    const result = await this.safeEncodeAsync(value);
    if (!result.success) {
      throw result.error;
    }
    return result.data;
  }

  /**
   * Async version of safeEncode
   */
  override async safeEncodeAsync(value: unknown): Promise<ParseResult<TInput>> {
    // First validate the output (async, so async refinements inside work)
    const outputResult = await this.outputValidator.safeParseAsync(value);
    if (!outputResult.success) {
      return { success: false, error: outputResult.error };
    }

    try {
      // Then encode to input (supports async)
      const encoded = await this.codecTransform.encode(outputResult.data);

      // Validate the encoded input
      return await this.inputValidator.safeParseAsync(encoded);
    } catch (error) {
      if (error instanceof VldError) {
        return { success: false, error };
      }
      return {
        success: false,
        error: new VldError([createIssue('custom', [], getMessages().codecEncodeFailed)]),
      };
    }
  }

  /**
   * Create a codec validator
   */
  static create<TInput, TOutput>(
    inputValidator: VldBase<unknown, TInput>,
    outputValidator: VldBase<unknown, TOutput>,
    codecTransform: CodecTransform<TInput, TOutput>
  ): VldCodec<TInput, TOutput> {
    return new VldCodec(inputValidator, outputValidator, codecTransform);
  }

  /**
   * Create a codec with input and output directions swapped.
   */
  static invert<TInput, TOutput>(codec: VldCodec<TInput, TOutput>): VldCodec<TOutput, TInput> {
    return codec.invert();
  }
}
