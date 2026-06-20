import { Controller, Get } from '@nestjs/common';

/**
 * Liveness/readiness endpoint. Intentionally NOT tenant-scoped: it exposes no
 * tenant data and exists so container orchestration and load balancers can
 * probe the backend. All tenant-scoped routes pass through the enforcement
 * pipeline; this one deliberately does not.
 */
@Controller('health')
export class HealthController {
  @Get()
  check(): { status: string; service: string } {
    return { status: 'ok', service: 'multi-tenant-school-management' };
  }
}
