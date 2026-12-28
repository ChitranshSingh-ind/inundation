const SUPERSCRIPT_MAP: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "+": "⁺",
  "-": "⁻",
  "n": "ⁿ",
};

function toSuperscript(exp: string): string {
  return exp
    .split("")
    .map((ch) => SUPERSCRIPT_MAP[ch] ?? ch)
    .join("");
}

/**
 * Converts common inline LaTeX delimiters and commands (e.g. `$x^2 + \pm \sqrt{3}$`)
 * into clean, readable plain/Unicode math without adding heavy math rendering deps.
 */
export function formatMathText(input?: string | null): string {
  if (!input) return "";

  let text = input
    // Strip display & inline dollar-math delimiters (avoid touching currency like "$10")
    .replace(/\$\$([\s\S]+?)\$\$/g, "$1")
    .replace(/\$([^\$\n]+?)\$/g, "$1")
    // Convert common fractions, roots, and operators
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)")
    .replace(/\\sqrt\{([^{}]+)\}/g, "√($1)")
    .replace(/\\pm\b/g, "±")
    .replace(/\\mp\b/g, "∓")
    .replace(/\\times\b/g, "×")
    .replace(/\\cdot\b/g, "·")
    .replace(/\\div\b/g, "÷")
    .replace(/\\leq\b|\\le\b/g, "≤")
    .replace(/\\geq\b|\\ge\b/g, "≥")
    .replace(/\\neq\b|\\ne\b/g, "≠")
    .replace(/\\approx\b/g, "≈")
    .replace(/\\Rightarrow\b/g, "⇒")
    .replace(/\\rightarrow\b|\\to\b/g, "→")
    .replace(/\\infty\b/g, "∞")
    .replace(/\\Delta\b/g, "Δ")
    .replace(/\\theta\b/g, "θ")
    .replace(/\\pi\b/g, "π")
    .replace(/\\alpha\b/g, "α")
    .replace(/\\beta\b/g, "β")
    .replace(/\\degree\b|\\circ\b/g, "°")
    .replace(/\\left\b|\\right\b/g, "")
    .replace(/\\text\{([^{}]+)\}/g, "$1")
    .replace(/\\,/g, " ");

  // Convert simple exponents like x^2 or x^{12} when all characters have Unicode superscripts
  text = text.replace(/\^\{([0-9+\-n]+)\}|\^([0-9])/g, (_match, braced?: string, single?: string) => {
    const raw = braced ?? single ?? "";
    if (!raw) return _match;
    const mapped = toSuperscript(raw);
    return mapped.length === raw.length ? mapped : _match;
  });

  return text;
}
