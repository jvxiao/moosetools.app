/**
 * Minimal JSON validator that reports the first offending offset.
 *
 * Why not just rely on JSON.parse: V8 gives a position only for some failures.
 * Common typos — `{"a":}`, `[1,2,,]` — produce "Unexpected token 'x' ... is not
 * valid JSON" with no offset at all, which is exactly the case where a line and
 * column number is most useful.
 */

class JsonError extends Error {
  index: number;

  constructor(message: string, index: number) {
    super(message);
    this.name = 'JsonError';
    this.index = index;
  }
}

export type JsonCheckResult =
  | { ok: true }
  | { ok: false; message: string; index: number; line: number; column: number };

const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;

class Parser {
  private src: string;
  private i = 0;

  constructor(src: string) {
    this.src = src;
  }

  private get length() {
    return this.src.length;
  }

  private fail(message: string, index = this.i): never {
    throw new JsonError(message, index);
  }

  private skipWhitespace() {
    while (this.i < this.length && ' \t\n\r'.includes(this.src[this.i])) this.i += 1;
  }

  private matches(word: string) {
    if (this.src.startsWith(word, this.i)) {
      this.i += word.length;
      return true;
    }
    return false;
  }

  parse() {
    this.value();
    this.skipWhitespace();
    if (this.i < this.length) {
      this.fail(`Unexpected non-whitespace character '${this.src[this.i]}' after JSON`);
    }
  }

  private value() {
    this.skipWhitespace();

    if (this.i >= this.length) this.fail('Unexpected end of JSON input');

    const char = this.src[this.i];

    if (char === '{') return this.object();
    if (char === '[') return this.array();
    if (char === '"') return this.string();
    if (char === '-' || (char >= '0' && char <= '9')) return this.number();
    if (this.matches('true') || this.matches('false') || this.matches('null')) return;

    this.fail(`Unexpected token '${char}'`);
  }

  private object() {
    this.i += 1; // {
    this.skipWhitespace();

    if (this.src[this.i] === '}') {
      this.i += 1;
      return;
    }

    for (;;) {
      this.skipWhitespace();
      if (this.i >= this.length) this.fail('Unexpected end of JSON input');
      if (this.src[this.i] !== '"') this.fail('Expected double-quoted property name');

      this.string();
      this.skipWhitespace();

      if (this.src[this.i] !== ':') this.fail("Expected ':' after property name");
      this.i += 1;

      this.value();
      this.skipWhitespace();

      const char = this.src[this.i];

      if (char === ',') {
        this.i += 1;
        continue;
      }

      if (char === '}') {
        this.i += 1;
        return;
      }

      if (this.i >= this.length) this.fail('Unexpected end of JSON input');
      this.fail("Expected ',' or '}' after property value");
    }
  }

  private array() {
    this.i += 1; // [
    this.skipWhitespace();

    if (this.src[this.i] === ']') {
      this.i += 1;
      return;
    }

    for (;;) {
      this.value();
      this.skipWhitespace();

      const char = this.src[this.i];

      if (char === ',') {
        this.i += 1;
        continue;
      }

      if (char === ']') {
        this.i += 1;
        return;
      }

      if (this.i >= this.length) this.fail('Unexpected end of JSON input');
      this.fail("Expected ',' or ']' after array element");
    }
  }

  private string() {
    const start = this.i;
    this.i += 1; // opening quote

    for (;;) {
      if (this.i >= this.length) this.fail('Unterminated string', start);

      const char = this.src[this.i];

      if (char === '"') {
        this.i += 1;
        return;
      }

      if (char === '\\') {
        this.i += 1;
        const escaped = this.src[this.i];

        if (escaped === undefined) this.fail('Unterminated string', start);

        if ('"\\/bfnrt'.includes(escaped)) {
          this.i += 1;
          continue;
        }

        if (escaped === 'u') {
          const hex = this.src.slice(this.i + 1, this.i + 5);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) this.fail('Bad Unicode escape sequence');
          this.i += 5;
          continue;
        }

        this.fail(`Bad escaped character '${escaped}'`);
      }

      if (char.charCodeAt(0) < 0x20) {
        this.fail('Bad control character in string literal');
      }

      this.i += 1;
    }
  }

  private number() {
    NUMBER.lastIndex = this.i;
    const match = NUMBER.exec(this.src);

    if (!match || match.index !== this.i) {
      this.fail(`Unexpected token '${this.src[this.i]}'`);
    }

    this.i = NUMBER.lastIndex;
  }
}

function positionOf(src: string, index: number) {
  let line = 1;
  let lineStart = 0;

  for (let i = 0; i < index && i < src.length; i += 1) {
    if (src[i] === '\n') {
      line += 1;
      lineStart = i + 1;
    }
  }

  return { line, column: index - lineStart + 1 };
}

export function checkJson(src: string): JsonCheckResult {
  const parser = new Parser(src);

  try {
    parser.parse();
    return { ok: true };
  } catch (error) {
    if (error instanceof JsonError) {
      const { line, column } = positionOf(src, error.index);
      return { ok: false, message: error.message, index: error.index, line, column };
    }

    return {
      ok: false,
      message: error instanceof Error ? error.message : String(error),
      index: 0,
      ...positionOf(src, 0),
    };
  }
}