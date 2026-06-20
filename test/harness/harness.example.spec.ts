import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '@app/app.module';
import { HealthController } from '@app/health.controller';
import { propertyLabel, MIN_PROPERTY_RUNS } from '@test/property/fc-config';

/**
 * Example/unit test harness check (Jest, the NestJS standard runner).
 *
 * Verifies the application wiring compiles and the example runner works. This
 * is the trivial passing example test required by the scaffold task; real
 * domain example tests are added per their respective tasks.
 */
describe('Test harness — example tests (Jest)', () => {
  it('compiles the full AppModule dependency graph', async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    expect(moduleRef).toBeDefined();

    const health = moduleRef.get(HealthController);
    expect(health.check()).toEqual({
      status: 'ok',
      service: 'multi-tenant-school-management',
    });

    await moduleRef.close();
  });

  describe('property-test tagging convention', () => {
    it('builds the canonical label', () => {
      expect(propertyLabel(1, 'tenant isolation holds')).toBe(
        'Feature: multi-tenant-school-management, Property 1: tenant isolation holds',
      );
    });

    it('trims surrounding whitespace in property text', () => {
      expect(propertyLabel(7, '  audit coverage  ')).toBe(
        'Feature: multi-tenant-school-management, Property 7: audit coverage',
      );
    });

    it('rejects non-positive property numbers', () => {
      expect(() => propertyLabel(0, 'x')).toThrow();
      expect(() => propertyLabel(-3, 'x')).toThrow();
    });

    it('rejects empty property text', () => {
      expect(() => propertyLabel(1, '   ')).toThrow();
    });

    it('enforces a 100-iteration minimum', () => {
      expect(MIN_PROPERTY_RUNS).toBe(100);
    });
  });
});
