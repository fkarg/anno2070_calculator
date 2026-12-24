import { describe, expect, it } from 'vitest';

import { ecoFertilityProductivity } from './eco-fertility';

describe('ecoFertilityProductivity', () => {
  it('returns 100% for stable ecobalance (-24 to 0)', () => {
    expect(ecoFertilityProductivity(0)).toBe(100);
    expect(ecoFertilityProductivity(-24)).toBe(100);
  });

  it('scales +1% per +2 eco up to 125% at +50', () => {
    expect(ecoFertilityProductivity(10)).toBe(105);
    expect(ecoFertilityProductivity(50)).toBe(125);
  });

  it('scales +1% per +9 eco from +51 to +500, capping at 175%', () => {
    expect(ecoFertilityProductivity(140)).toBe(135);
    expect(ecoFertilityProductivity(500)).toBe(175);
    expect(ecoFertilityProductivity(900)).toBe(175);
  });

  it('reduces productivity for negative ecobalance below -24 down to 50%', () => {
    expect(ecoFertilityProductivity(-100)).toBeLessThan(100);
    expect(ecoFertilityProductivity(-500)).toBe(50);
    expect(ecoFertilityProductivity(-800)).toBe(50);
  });
});
