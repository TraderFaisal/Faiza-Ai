/**
 * Safe recursive-descent mathematical expression evaluator.
 * Strictly avoids eval() and new Function() to stay immune to code injection.
 */

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

const ALLOWED_FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin: (x) => Math.sin(x),
  cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x),
  cot: (x) => 1 / Math.tan(x),
  sec: (x) => 1 / Math.cos(x),
  csc: (x) => 1 / Math.sin(x),
  cosec: (x) => 1 / Math.sin(x),
  asin: (x) => Math.asin(x),
  acos: (x) => Math.acos(x),
  atan: (x) => Math.atan(x),
  sinh: (x) => Math.sinh(x),
  cosh: (x) => Math.cosh(x),
  tanh: (x) => Math.tanh(x),
  sqrt: (x) => Math.sqrt(x),
  cbrt: (x) => Math.cbrt(x),
  abs: (x) => Math.abs(x),
  ln: (x) => Math.log(x),
  log: (x) => Math.log10(x),
  log10: (x) => Math.log10(x),
  log2: (x) => Math.log2(x),
  exp: (x) => Math.exp(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x) => Math.round(x),
  pow: (a, b) => Math.pow(a, b),
};

const ALLOWED_CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

function sanitizeFormulaString(raw: string): string {
  return raw
    .trim()
    .replace(/^y\s*=\s*/i, '')
    .replace(/^f\s*\(\s*x\s*\)\s*=\s*/i, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−|–/g, '-')
    .replace(/π/g, 'pi')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*([a-zA-Z0-9.]+)/g, 'sqrt($1)');
}

function tokenize(expr: string): Token[] {
  const cleaned = sanitizeFormulaString(expr);
  if (cleaned.length === 0 || cleaned.length > 240) {
    throw new Error('Expression length out of bounds.');
  }
  const rawTokens: Token[] = [];
  let i = 0;

  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < cleaned.length && /[0-9.]/.test(cleaned[i])) {
        numStr += cleaned[i];
        i += 1;
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error(`Invalid number: ${numStr}`);
      rawTokens.push({ type: 'number', value: val });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < cleaned.length && /[a-zA-Z0-9]/.test(cleaned[i])) {
        id += cleaned[i];
        i += 1;
      }
      rawTokens.push({ type: 'ident', value: id.toLowerCase() });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      rawTokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    if (ch === '(') {
      rawTokens.push({ type: 'lparen' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      rawTokens.push({ type: 'rparen' });
      i += 1;
      continue;
    }
    if (ch === ',') {
      rawTokens.push({ type: 'comma' });
      i += 1;
      continue;
    }
    throw new Error(`Unsupported character in expression: ${ch}`);
  }

  // Insert implicit multiplication (e.g. 2x -> 2*x, 2(x+1) -> 2*(x+1), x(x+1) -> x*(x+1), )( -> )*( )
  const out: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx += 1) {
    const prev = out[out.length - 1];
    const curr = rawTokens[idx];
    if (prev) {
      const prevIsVal =
        prev.type === 'number' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !(prev.value in ALLOWED_FUNCTIONS));
      const currIsVal =
        curr.type === 'number' || curr.type === 'lparen' || curr.type === 'ident';
      if (prevIsVal && currIsVal) {
        out.push({ type: 'op', value: '*' });
      }
    }
    out.push(curr);
  }
  return out;
}

export function compileMathExpression(raw: string): (x: number) => number {
  const tokens = tokenize(raw);

  return (xVal: number): number => {
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseExpression(): number {
      let left = parseTerm();
      while (peek()?.type === 'op' && ((peek() as { value: string }).value === '+' || (peek() as { value: string }).value === '-')) {
        const op = (consume() as { value: string }).value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm(): number {
      let left = parseUnary();
      while (peek()?.type === 'op' && ((peek() as { value: string }).value === '*' || (peek() as { value: string }).value === '/')) {
        const op = (consume() as { value: string }).value;
        const right = parseUnary();
        left = op === '*' ? left * right : left / right;
      }
      return left;
    }

    function parseUnary(): number {
      if (peek()?.type === 'op' && (peek() as { value: string }).value === '+') {
        consume();
        return parseUnary();
      }
      if (peek()?.type === 'op' && (peek() as { value: string }).value === '-') {
        consume();
        return -parseUnary();
      }
      return parsePower();
    }

    function parsePower(): number {
      const base = parsePrimary();
      if (peek()?.type === 'op' && (peek() as { value: string }).value === '^') {
        consume();
        const exponent = parseUnary();
        return Math.pow(base, exponent);
      }
      return base;
    }

    function parsePrimary(): number {
      const tok = peek();
      if (!tok) throw new Error('Unexpected end of expression.');
      if (tok.type === 'number') {
        consume();
        return tok.value;
      }
      if (tok.type === 'ident') {
        consume();
        if (tok.value === 'x') return xVal;
        if (tok.value in ALLOWED_CONSTANTS) return ALLOWED_CONSTANTS[tok.value];
        const fn = ALLOWED_FUNCTIONS[tok.value];
        if (!fn) throw new Error(`Unknown identifier: ${tok.value}`);
        if (peek()?.type === 'lparen') {
          consume();
          const args: number[] = [];
          if (peek()?.type !== 'rparen') {
            args.push(parseExpression());
            while (peek()?.type === 'comma') {
              consume();
              args.push(parseExpression());
            }
          }
          if (peek()?.type !== 'rparen') throw new Error('Missing closing parenthesis.');
          consume();
          return fn(...args);
        }
        throw new Error(`Function ${tok.value} requires parentheses.`);
      }
      if (tok.type === 'lparen') {
        consume();
        const val = parseExpression();
        if (peek()?.type !== 'rparen') throw new Error('Missing closing parenthesis.');
        consume();
        return val;
      }
      throw new Error('Unexpected token in expression.');
    }

    const result = parseExpression();
    if (pos !== tokens.length) throw new Error('Trailing tokens in expression.');
    return result;
  };
}

export function sampleMathFunction(
  expression: string,
  xMin = -10,
  xMax = 10,
  steps = 240
): Array<{ x: number; y: number } | null> {
  const fn = compileMathExpression(expression);
  const safeMin = Number.isFinite(xMin) ? xMin : -10;
  const safeMax = Number.isFinite(xMax) && xMax > safeMin ? xMax : safeMin + 20;
  const count = Math.max(40, Math.min(600, steps));
  const dx = (safeMax - safeMin) / count;
  const points: Array<{ x: number; y: number } | null> = [];

  for (let i = 0; i <= count; i += 1) {
    const x = safeMin + i * dx;
    try {
      const y = fn(x);
      if (Number.isFinite(y) && Math.abs(y) < 1e6) {
        points.push({ x, y });
      } else {
        points.push(null);
      }
    } catch {
      points.push(null);
    }
  }
  return points;
}
