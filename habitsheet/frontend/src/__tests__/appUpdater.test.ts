import { describe, it, expect } from 'vitest';
import { compareSemver } from '../services/appUpdater';

describe('appUpdater semver comparison', () => {
  it('detects newer versions with or without v prefix', () => {
    expect(compareSemver('v1.0.1', '1.0.0')).toBe(1);
    expect(compareSemver('1.1.0', '1.0.9')).toBe(1);
    expect(compareSemver('2.0.0', '1.9.9')).toBe(1);
  });

  it('detects equal and older versions', () => {
    expect(compareSemver('v1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('1.0.0', '1.0.1')).toBe(-1);
  });
});
