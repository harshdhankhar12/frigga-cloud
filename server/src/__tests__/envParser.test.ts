import { describe, expect, it } from 'vitest';
import { inferIsSecret, parseEnvText } from '../utils/envParser.js';

describe('envParser', () => {
  it('parses standard, quoted, exported, and URI values while skipping comments', () => {
    const raw = `
# Application config
PORT=5000
export NODE_ENV="production"
MONGODB_URI='mongodb+srv://user:pass@cluster.example.net/envguard?retryWrites=true&w=majority'
APP_TITLE="EnvGuard Workspace"
`;

    const result = parseEnvText(raw);

    expect(result.errors).toHaveLength(0);
    expect(result.entries).toHaveLength(4);
    expect(result.entries[0]).toMatchObject({
      key: 'PORT',
      value: '5000',
      isSecret: false,
    });
    expect(result.entries[1]).toMatchObject({
      key: 'NODE_ENV',
      value: 'production',
      isSecret: false,
    });
    expect(result.entries[2]).toMatchObject({
      key: 'MONGODB_URI',
      value: 'mongodb+srv://user:pass@cluster.example.net/envguard?retryWrites=true&w=majority',
      isSecret: true,
    });
    expect(result.entries[3]).toMatchObject({
      key: 'APP_TITLE',
      value: 'EnvGuard Workspace',
      isSecret: false,
    });
  });

  it('reports line-level errors for malformed lines, invalid keys, and duplicate keys', () => {
    const raw = `
INVALID LINE WITHOUT EQUALS
bad-key=123
PORT=5000
PORT=5001
`;

    const result = parseEnvText(raw);

    expect(result.entries).toHaveLength(1);
    expect(result.errors).toHaveLength(3);
    expect(result.errors[0]?.lineNumber).toBe(2);
    expect(result.errors[1]?.lineNumber).toBe(3);
    expect(result.errors[2]?.lineNumber).toBe(5);
  });

  it('infers secret status for sensitive key names', () => {
    expect(inferIsSecret('JWT_SECRET')).toBe(true);
    expect(inferIsSecret('STRIPE_API_KEY')).toBe(true);
    expect(inferIsSecret('DB_PASSWORD')).toBe(true);
    expect(inferIsSecret('PORT')).toBe(false);
    expect(inferIsSecret('LOG_LEVEL')).toBe(false);
  });
});
