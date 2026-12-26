import { Controller, Get, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { sql } from 'drizzle-orm';
import { DB } from '../database/database.service';
import type { Database } from '@hammock/db';
import { Public } from '../common/decorators/public.decorator';
import { JobsService } from '../common/jobs.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly jobs: JobsService,
  ) {}

  @Public()
  @Get()
  alive() {
    return { status: 'ok', service: 'api', timestamp: new Date().toISOString() };
  }

  @Public()
  @Get('ready')
  async ready() {
    const checks: Record<string, any> = {};
    let ok = true;
    try {
      await this.db.execute(sql`select 1`);
      checks.database = 'ok';
    } catch {
      checks.database = 'error';
      ok = false;
    }
    checks.aiService = process.env.AI_SERVICE_URL ? 'configured' : 'not_configured';
    checks.redis = process.env.REDIS_URL ? 'configured' : 'not_configured';
    checks.jobs = await this.jobs.status();
    checks.storage = process.env.STORAGE_PROVIDER ?? 'local';
    checks.smtp = process.env.SMTP_HOST ? 'configured' : 'not_configured';
    return {
      status: ok ? 'ready' : 'degraded',
      checks,
      timestamp: new Date().toISOString(),
    };
  }
}
