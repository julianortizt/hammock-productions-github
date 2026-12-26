import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

export interface MailResult {
  delivered: boolean;
  reason?: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor(private readonly config: ConfigService) {
    const host = this.config.get<string>('SMTP_HOST');
    if (host) {
      this.transporter = nodemailer.createTransport({
        host,
        port: Number(this.config.get('SMTP_PORT') ?? 587),
        secure: Number(this.config.get('SMTP_PORT') ?? 587) === 465,
        auth: this.config.get<string>('SMTP_USER')
          ? {
              user: this.config.get<string>('SMTP_USER'),
              pass: this.config.get<string>('SMTP_PASSWORD'),
            }
          : undefined,
      });
    }
  }

  get configured(): boolean {
    return this.transporter !== null;
  }

  async send(to: string, subject: string, text: string, html?: string): Promise<MailResult> {
    if (!this.transporter) {
      // Sin SMTP no se simula un envío: se registra que no se entregó.
      this.logger.warn(`SMTP no configurado. Correo NO enviado a ${to} — asunto: ${subject}`);
      return { delivered: false, reason: 'smtp_not_configured' };
    }
    try {
      await this.transporter.sendMail({
        from: this.config.get<string>('SMTP_FROM') ?? 'no-reply@example.invalid',
        to,
        subject,
        text,
        html,
      });
      return { delivered: true };
    } catch (error) {
      this.logger.error(`Error enviando correo a ${to}: ${(error as Error).message}`);
      return { delivered: false, reason: 'smtp_error' };
    }
  }
}
