import { ENV_KEY_REGEX } from '../validators/env.validators.js';

export interface ParsedEnvEntry {
  key: string;
  value: string;
  isSecret: boolean;
  lineNumber: number;
}

export interface EnvParseError {
  lineNumber: number;
  raw: string;
  message: string;
}

export interface EnvParseResult {
  entries: ParsedEnvEntry[];
  errors: EnvParseError[];
}

const SECRET_KEY_PATTERN = /(SECRET|KEY|TOKEN|PASSWORD|PASS|URI|PRIVATE|AUTH|CREDENTIAL)/i;

export function inferIsSecret(key: string): boolean {
  return SECRET_KEY_PATTERN.test(key);
}

function stripSurroundingQuotes(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return trimmed.slice(1, -1);
    }
  }
  return trimmed;
}

export function parseEnvText(rawText: string): EnvParseResult {
  const lines = rawText.split(/\r?\n/);
  const entries: ParsedEnvEntry[] = [];
  const errors: EnvParseError[] = [];
  const seenKeys = new Set<string>();

  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    const trimmed = rawLine.trim();

    if (!trimmed || trimmed.startsWith('#')) {
      return;
    }

    const normalizedLine = trimmed.startsWith('export ')
      ? trimmed.slice(7).trim()
      : trimmed;

    const eqIndex = normalizedLine.indexOf('=');
    if (eqIndex <= 0) {
      errors.push({
        lineNumber,
        raw: rawLine,
        message: 'Expected KEY=VALUE format',
      });
      return;
    }

    const rawKey = normalizedLine.slice(0, eqIndex).trim().toUpperCase();
    const rawValue = normalizedLine.slice(eqIndex + 1);

    if (!ENV_KEY_REGEX.test(rawKey)) {
      errors.push({
        lineNumber,
        raw: rawLine,
        message: `Invalid key "${rawKey}". Use UPPER_SNAKE_CASE`,
      });
      return;
    }

    if (seenKeys.has(rawKey)) {
      errors.push({
        lineNumber,
        raw: rawLine,
        message: `Duplicate key "${rawKey}" in import payload`,
      });
      return;
    }

    seenKeys.add(rawKey);
    entries.push({
      key: rawKey,
      value: stripSurroundingQuotes(rawValue),
      isSecret: inferIsSecret(rawKey),
      lineNumber,
    });
  });

  return { entries, errors };
}
