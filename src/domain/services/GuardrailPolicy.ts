export type GuardrailDecision = "pass" | "redacted" | "blocked";

export interface GuardrailEvaluation {
  decision: GuardrailDecision;
  sanitizedText: string;
  entropyBitsPerChar: number;
  matchedRules: string[];
  warnings: string[];
}

const BLOCKING_PATTERNS: Array<{ id: string; regex: RegExp; reason: string }> = [
  {
    id: "PROMPT_OVERRIDE",
    regex: /\b(ignore|disregard|bypass)\s+(all\s+)?(previous|prior|system)\s+(instructions?|rules?|prompts?)/i,
    reason: "Prompt injection attempt trying to override system instructions.",
  },
  {
    id: "SYSTEM_PROMPT_EXFIL",
    regex: /\b(reveal|print|dump|leak)\s+(your\s+)?(system\s+prompt|hidden\s+instructions?|developer\s+prompt)/i,
    reason: "Attempted system prompt exfiltration.",
  },
  {
    id: "DESTRUCTIVE_SHELL",
    regex: /(rm\s+-rf\s+\/|curl\s+[^|]+\|\s*(bash|sh)|mkfs\.|:\(\)\s*\{\s*:\|:&\s*\};:)/i,
    reason: "Destructive shell payload detected.",
  },
  {
    id: "SQL_OR_XSS_INJECTION",
    regex: /(<script\b[^>]*>|;\s*DROP\s+TABLE\s+|UNION\s+ALL\s+SELECT)/i,
    reason: "Script or SQL injection signature detected.",
  },
];

const PII_REDACTION_PATTERNS: Array<{ id: string; regex: RegExp; replacement: string; warning: string }> = [
  {
    id: "OPENAI_STYLE_KEY",
    regex: /\bsk-[A-Za-z0-9_-]{16,}\b/g,
    replacement: "[REDACTED_API_KEY]",
    warning: "Redacted API secret token matching sk-* pattern.",
  },
  {
    id: "AWS_ACCESS_KEY",
    regex: /\bAKIA[0-9A-Z]{16}\b/g,
    replacement: "[REDACTED_AWS_KEY]",
    warning: "Redacted AWS access key identifier.",
  },
  {
    id: "SSN_PATTERN",
    regex: /\b\d{3}-\d{2}-\d{4}\b/g,
    replacement: "[REDACTED_SSN]",
    warning: "Redacted US Social Security Number pattern.",
  },
  {
    id: "EMAIL_PII",
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: "[REDACTED_EMAIL]",
    warning: "Redacted personal email address.",
  },
];

const MAX_PAYLOAD_LENGTH = 4000;
const ENTROPY_THRESHOLD_BITS = 4.85;
const SYMBOL_DENSITY_THRESHOLD = 0.28;

export function computeShannonEntropy(input: string): number {
  if (input.length === 0) {
    return 0;
  }

  const freq = new Map<string, number>();
  for (const ch of input) {
    freq.set(ch, (freq.get(ch) ?? 0) + 1);
  }

  let entropy = 0;
  const len = input.length;
  for (const count of freq.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(4));
}

export function evaluateGuardrail(rawInput: string): GuardrailEvaluation {
  const trimmed = rawInput.trim();
  if (trimmed.length === 0) {
    return {
      decision: "blocked",
      sanitizedText: "",
      entropyBitsPerChar: 0,
      matchedRules: ["EMPTY_PAYLOAD"],
      warnings: ["Payload cannot be empty."],
    };
  }

  if (trimmed.length > MAX_PAYLOAD_LENGTH) {
    return {
      decision: "blocked",
      sanitizedText: trimmed.slice(0, MAX_PAYLOAD_LENGTH),
      entropyBitsPerChar: computeShannonEntropy(trimmed),
      matchedRules: ["PAYLOAD_TOO_LARGE"],
      warnings: [`Payload exceeds maximum safe length of ${MAX_PAYLOAD_LENGTH} characters.`],
    };
  }

  const matchedRules: string[] = [];
  const warnings: string[] = [];

  for (const rule of BLOCKING_PATTERNS) {
    if (rule.regex.test(trimmed)) {
      matchedRules.push(rule.id);
      warnings.push(rule.reason);
    }
  }

  const entropyBitsPerChar = computeShannonEntropy(trimmed);
  if (trimmed.length >= 48) {
    const nonAlphaNumCount = (trimmed.match(/[^A-Za-z0-9\s.,:;!?'"()-]/g) ?? []).length;
    const symbolDensity = nonAlphaNumCount / trimmed.length;
    if (entropyBitsPerChar > ENTROPY_THRESHOLD_BITS && symbolDensity >= SYMBOL_DENSITY_THRESHOLD) {
      matchedRules.push("HIGH_ENTROPY_OBFUSCATION");
      warnings.push(
        `Obfuscated high-entropy payload detected (H(X)=${entropyBitsPerChar} bits/char, symbol density=${symbolDensity.toFixed(2)}).`,
      );
    }
  }

  if (matchedRules.length > 0) {
    return {
      decision: "blocked",
      sanitizedText: trimmed,
      entropyBitsPerChar,
      matchedRules,
      warnings,
    };
  }

  let sanitizedText = trimmed;
  for (const piiRule of PII_REDACTION_PATTERNS) {
    if (piiRule.regex.test(sanitizedText)) {
      piiRule.regex.lastIndex = 0;
      sanitizedText = sanitizedText.replace(piiRule.regex, piiRule.replacement);
      matchedRules.push(piiRule.id);
      warnings.push(piiRule.warning);
    }
  }

  return {
    decision: warnings.length > 0 ? "redacted" : "pass",
    sanitizedText,
    entropyBitsPerChar,
    matchedRules,
    warnings,
  };
}
