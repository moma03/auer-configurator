/** Millimetres per unit that may follow a number. A bare number is in mm. */
const UNITS: Record<string, number> = { mm: 1, cm: 10, m: 1000, in: 25.4, '"': 25.4 };

const TOKEN = /\s*(?:(\d+(?:[.,]\d*)?|[.,]\d+)|(mm|cm|m|in|")|([-+*/()]))/iy;

type Token = { kind: 'number' | 'unit' | 'sign'; text: string };

/** `length` marks values written with a unit, so that 2 cm × 2 cm is refused. */
interface Quantity {
  value: number;
  length: boolean;
}

function tokenise(text: string): Token[] | null {
  const source = text.trim().replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  const tokens: Token[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < source.length) {
    const match = TOKEN.exec(source);
    if (!match) return null;
    const [, number, unit, sign] = match;
    if (number) tokens.push({ kind: 'number', text: number.replace(',', '.') });
    else if (unit) tokens.push({ kind: 'unit', text: unit.toLowerCase() });
    else tokens.push({ kind: 'sign', text: sign });
  }
  return tokens;
}

/** Recursive descent: sum → product → operand. Every step gives null on bad input. */
class Calculation {
  private at = 0;
  constructor(private readonly tokens: Token[], private readonly units: boolean) {}

  result(): number | null {
    const sum = this.sum();
    return sum && this.at === this.tokens.length && Number.isFinite(sum.value) ? sum.value : null;
  }

  /** Takes the next token if it is one of these signs. */
  private take(...signs: string[]): string | null {
    const token = this.tokens[this.at];
    if (token?.kind !== 'sign' || !signs.includes(token.text)) return null;
    this.at++;
    return token.text;
  }

  private sum(): Quantity | null {
    const lead = this.take('+', '-');
    let left = this.product();
    if (left && lead === '-') left = { ...left, value: -left.value };
    for (let sign; left && (sign = this.take('+', '-')); ) {
      const right = this.product();
      left = right && {
        value: sign === '+' ? left.value + right.value : left.value - right.value,
        length: left.length || right.length,
      };
    }
    return left;
  }

  private product(): Quantity | null {
    let left = this.operand();
    for (let sign; left && (sign = this.take('*', '/')); ) {
      const right = this.operand();
      // An area or a ratio is no length.
      if (!right || (right.length && (left.length || sign === '/'))) return null;
      left = {
        value: sign === '*' ? left.value * right.value : left.value / right.value,
        length: left.length || right.length,
      };
    }
    return left;
  }

  private operand(): Quantity | null {
    if (this.take('(')) {
      const inner = this.sum();
      return this.take(')') ? inner : null;
    }
    const number = this.tokens[this.at];
    if (number?.kind !== 'number') return null;
    this.at++;
    const unit = this.tokens[this.at];
    if (unit?.kind !== 'unit') return { value: Number(number.text), length: false };
    if (!this.units) return null;
    this.at++;
    return { value: Number(number.text) * UNITS[unit.text], length: true };
  }
}

/**
 * A number, "12,5" or "12.5", or a calculation such as "60,4 + 2 cm" or
 * "(56 - 2) / 3". Units are converted to mm, and refused unless `units` is set.
 * Null for anything else, including a calculation that is only half typed.
 */
export function parseNumber(text: string, units = false): number | null {
  const tokens = tokenise(text);
  return tokens && new Calculation(tokens, units).result();
}

/** A count: dots, commas and spaces before three digits group them, so "11.550" is 11550. */
export function parseCount(text: string): number | null {
  const count = parseNumber(text.replace(/(\d)[.,'\s](?=\d{3}(?!\d))/g, '$1'));
  return count === null ? null : Math.round(count);
}
