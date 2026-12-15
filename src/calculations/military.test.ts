import { describe, expect, test } from 'vitest';

import { unitLimit } from './military';

describe('unitLimit', () => {
  test('adds rounded-down points per faction and tier to a base of 10', () => {
    // Eco 59 workers -> 1; Tycoon 60 workers -> 2 (counted separately);
    // Tech 18 lab assistants -> 1 and 133 geniuses -> 1.
    expect(unitLimit({ eco: [59, 0, 0, 0], tycoon: [60, 0, 0, 0], tech: [18, 0, 133] })).toBe(10 + 1 + 2 + 1 + 1);
    expect(unitLimit({ eco: [0, 0, 0, 1000], tycoon: [0, 0, 0, 0], tech: [0, 0, 0] })).toBe(20);
  });

  test('is unknown while a population is invalid', () => {
    expect(unitLimit({ eco: null, tycoon: [0, 0, 0, 0], tech: [0, 0, 0] })).toBeNull();
  });
});
