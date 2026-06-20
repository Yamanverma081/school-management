import * as fc from 'fast-check';

/**
 * Shared fast-check configuration and tagging convention for the
 * Multi-Tenant School Management System.
 *
 * Every property test in this codebase MUST be declared through {@link propertyTest}
 * (or use {@link propertyLabel} + {@link assertProperty}) so that:
 *   1. The test name follows the convention
 *      `Feature: multi-tenant-school-management, Property {n}: {text}`.
 *   2. The property is exercised for at least {@link MIN_PROPERTY_RUNS} iterations.
 *
 * This is the single source of truth for the 100-iteration minimum. Individual
 * tests may request MORE runs, but never fewer.
 */

/** Feature name used in every property-test tag. */
export const FEATURE_NAME = 'multi-tenant-school-management';

/** Minimum number of iterations every property test must run. */
export const MIN_PROPERTY_RUNS = 100;

/**
 * Build the canonical property-test label.
 *
 * @example
 *   propertyLabel(1, 'tenant isolation holds for all reads')
 *   // => 'Feature: multi-tenant-school-management, Property 1: tenant isolation holds for all reads'
 */
export function propertyLabel(propertyNumber: number, text: string): string {
  if (!Number.isInteger(propertyNumber) || propertyNumber < 1) {
    throw new Error(
      `Property number must be a positive integer, got: ${propertyNumber}`,
    );
  }
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    throw new Error('Property text must not be empty');
  }
  return `Feature: ${FEATURE_NAME}, Property ${propertyNumber}: ${trimmed}`;
}

/**
 * Run a fast-check property with the enforced iteration minimum.
 * The effective run count is `max(MIN_PROPERTY_RUNS, params.numRuns ?? 0)`.
 */
export function assertProperty<Ts extends [unknown, ...unknown[]]>(
  property: fc.IRawProperty<Ts>,
  params: fc.Parameters<Ts> = {},
): void {
  const requested = params.numRuns ?? MIN_PROPERTY_RUNS;
  const numRuns = Math.max(MIN_PROPERTY_RUNS, requested);
  fc.assert(property, { ...params, numRuns });
}

/**
 * Register a Jest test for a design property, tagged per the convention and
 * guaranteed to run at least {@link MIN_PROPERTY_RUNS} iterations.
 *
 * @example
 *   propertyTest(1, 'addition is commutative',
 *     fc.property(fc.integer(), fc.integer(), (a, b) => a + b === b + a));
 */
export function propertyTest<Ts extends [unknown, ...unknown[]]>(
  propertyNumber: number,
  text: string,
  property: fc.IRawProperty<Ts>,
  params: fc.Parameters<Ts> = {},
): void {
  // `it` is provided by the Jest test environment.
  it(propertyLabel(propertyNumber, text), () => {
    assertProperty(property, params);
  });
}
