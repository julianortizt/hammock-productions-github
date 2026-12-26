import { Body, Controller, Get, Inject, Injectable, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { and, desc, eq, isNull, or } from 'drizzle-orm';
import { auditLogs, notifications, users, type Database } from '@hammock/db';
import { DB } from '../database/database.service';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { CreateNotificationDto } from './notifications.dto';

@Injectable()
export class NotificationsService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(user: AuthenticatedUser, unreadOnly = false) {
    const conditions = [eq(notifications.orgId, user.orgId), or(eq(notifications.userId, user.userId), isNull(notifications.userId))!];
    if (unreadOnly) conditions.push(isNull(notifications.readAt));
    return this.db
      .select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt))
      .limit(100);
  }

  async markRead(user: AuthenticatedUser, id: string) {
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, id), eq(notifications.orgId, user.orgId)));
    return { read: true };
  }

  async markAllRead(user: AuthenticatedUser) {
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.orgId, user.orgId),
          or(eq(notifications.userId, user.userId), isNull(notifications.userId))!,
          isNull(notifications.readAt),
        ),
      );
    return { read: true };
  }

  async create(user: AuthenticatedUser, dto: CreateNotificationDto) {
    const [created] = await this.db
      .insert(notifications)
      .values({
        orgId: user.orgId,
        userId: dto.userId,
        channel: dto.channel ?? 'in_app',
        type: dto.type,
        title: dto.title,
        body: dto.body,
      })
      .returning();
    return created;
  }

  async auditLogs(user: AuthenticatedUser, limit = 100) {
    const rows = await this.db
      .select({
        id: auditLogs.id,
        actorId: auditLogs.actorId,
        actorName: users.fullName,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        metadata: auditLogs.metadata,
        ip: auditLogs.ip,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorId, users.id))
      .where(eq(auditLogs.orgId, user.orgId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(Math.min(limit, 500));
    return rows;
  }
}

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller()
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get('notifications')
  list(@CurrentUser() user: AuthenticatedUser, @Query('unread') unread?: string) {
    return this.service.list(user, unread === 'true');
  }

  @Post('notifications')
  @RequirePermissions('notification:write')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateNotificationDto) {
    return this.service.create(user, dto);
  }

  @Post('notifications/:id/read')
  read(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.markRead(user, id);
  }

  @Post('notifications/read-all')
  readAll(@CurrentUser() user: AuthenticatedUser) {
    return this.service.markAllRead(user);
  }

  @Get('audit-logs')
  @RequirePermissions('audit:read')
  audit(@CurrentUser() user: AuthenticatedUser, @Query('limit') limit?: string) {
    return this.service.auditLogs(user, limit ? Number(limit) : 100);
  }
}
