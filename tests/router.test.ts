import { describe, expect, it } from 'vitest';
import { isLegacySingPractice, upgradeLegacyHash } from '../src/lib/legacyRoutes';

describe('links to renamed tabs', () => {
  it('sends Anchor to Tune pitch and Sing test to Test sing', () => {
    expect(upgradeLegacyHash('#/anchor/tune')).toBe('#/tune/pitch');
    expect(upgradeLegacyHash('#/anchor')).toBe('#/tune/pitch');
    expect(upgradeLegacyHash('#/anchor/unknown')).toBe('#/tune/pitch');
    expect(upgradeLegacyHash('#/sing-test')).toBe('#/test/sing');
    expect(upgradeLegacyHash('sing-test?x=1')).toBe('#/test/sing?x=1');
  });

  it('sends Sing practice to Test sing, flagged so the live pitch meter turns on', () => {
    expect(upgradeLegacyHash('#/sing-practice')).toBe('#/test/sing');
    expect(isLegacySingPractice('#/sing-practice')).toBe(true);
    expect(isLegacySingPractice('#/sing-test')).toBe(false);
    expect(isLegacySingPractice('#/test/sing')).toBe(false);
  });

  it('leaves current routes alone', () => {
    for (const hash of ['', '#/', '#/tune/pitch', '#/test/sing', '#/identify/chroma', '#/read/name', '#/read/sing']) {
      expect(upgradeLegacyHash(hash)).toBeNull();
    }
  });
});
