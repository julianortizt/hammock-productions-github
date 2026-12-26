import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Queue, Worker, type JobsOptions } from "bullmq";
import IORedis from "ioredis";

type JobPayload = { kind: "publish_publication"; publicationId: string; orgId: string } | { kind: "send_newsletter"; newsletterId: string; orgId: string; userId: string };

@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);
  private connection: IORedis | null = null;
  private queue: Queue<JobPayload> | null = null;
  private worker: Worker<JobPayload> | null = null;
  private handler: ((job: JobPayload) => Promise<void>) | null = null;

  setHandler(handler: (job: JobPayload) => Promise<void>) {
    this.handler = handler;
  }

  async onModuleInit() {
    const url = process.env.REDIS_URL;
    if (!url) {
      this.logger.log("REDIS_URL no configurado: jobs en modo inline/fallback.");
      return;
    }
    let connection: IORedis | null = null;
    try {
      connection = new IORedis(url, {
        maxRetriesPerRequest: null,
        lazyConnect: true,
        enableReadyCheck: false,
        retryStrategy: (times) => (times > 2 ? null : Math.min(times * 250, 500)),
      });
      connection.on("error", (err) => {
        this.logger.warn(`Redis/jobs: ${err.message}`);
      });
      await connection.connect();
      this.connection = connection;
      this.queue = new Queue<JobPayload>("hammock-jobs", { connection: this.connection });
      this.worker = new Worker<JobPayload>(
        "hammock-jobs",
        async (job) => {
          if (!this.handler) throw new Error("Jobs handler no registrado");
          await this.handler(job.data);
        },
        { connection: this.connection, concurrency: 3 },
      );
      this.worker.on("failed", (job, err) => this.logger.error(`Job ${job?.name ?? "unknown"} failed: ${err.message}`));
      this.logger.log("BullMQ worker activo.");
    } catch (err) {
      this.logger.warn(`No se pudo iniciar BullMQ (${(err as Error).message}). Se usará fallback inline.`);
      this.queue = null;
      this.worker = null;
      if (connection) {
        try { connection.removeAllListeners(); await connection.quit(); } catch { try { connection.disconnect(); } catch {} }
      }
      this.connection = null;
    }
  }

  async enqueue(name: string, data: JobPayload, opts?: JobsOptions) {
    if (this.queue) {
      await this.queue.add(name, data, { removeOnComplete: 100, removeOnFail: 100, attempts: 3, backoff: { type: "exponential", delay: 2000 }, ...opts });
      return { queued: true, mode: "bullmq" as const };
    }
    if (this.handler) {
      await this.handler(data);
      return { queued: false, mode: "inline" as const };
    }
    return { queued: false, mode: "noop" as const };
  }

  async status() {
    return {
      redisConfigured: Boolean(process.env.REDIS_URL),
      mode: this.queue ? "bullmq" : "inline",
      workerActive: Boolean(this.worker),
    };
  }

  async onModuleDestroy() {
    await this.worker?.close().catch(() => undefined);
    await this.queue?.close().catch(() => undefined);
    if (this.connection) {
      try { this.connection.removeAllListeners(); } catch {}
      await this.connection.quit().catch(() => { try { this.connection?.disconnect(); } catch {} });
    }
  }
}
