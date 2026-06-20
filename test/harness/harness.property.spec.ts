import * as fc from 'fast-check';
import { propertyTest, assertProperty } from '@test/property/fc-config';

/**
 * Property-test harness check (fast-check).
 *
 * Demonstrates the shared property-test helper, the 100-iteration minimum, and
 * the tagging convention `Feature: multi-tenant-school-management, Property {n}: {text}`.
 *
 * This is the trivial demonstration property required by the scaffold task. It
 * uses placeholder property number 0... no — property numbers are positive, so
 * we use a representative example. Real design properties (1..53) are added per
 * their respective tasks. Here we use property number 1 purely to show the
 * convention end-to-end; it is replaced by the real Property 1 in Task 3.
 */
describe('Test harness — property tests (fast-check)', () => {
  // Registered via the shared helper: name is tagged and runs >= 100 iterations.
  propertyTest(
    1,
    'integer minor-unit addition is commutative (harness demonstration)',
    fc.property(
      fc.integer({ min: 0, max: 1_000_000_000 }),
      fc.integer({ min: 0, max: 1_000_000_000 }),
      (a, b) => a + b === b + a,
    ),
  );

  it('runs at least 100 iterations through assertProperty', () => {
    let runs = 0;
    assertProperty(
      fc.property(fc.integer(), () => {
        runs += 1;
        return true;
      }),
    );
    expect(runs).toBeGreaterThanOrEqual(100);
  });

  it('never runs fewer than the minimum even if a smaller count is requested', () => {
    let runs = 0;
    assertProperty(
      fc.property(fc.integer(), () => {
        runs += 1;
        return true;
      }),
      { numRuns: 5 },
    );
    expect(runs).toBeGreaterThanOrEqual(100);
  });
});
