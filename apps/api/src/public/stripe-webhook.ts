import { createHmac, timingSafeEqual } from 'node:crypto';

export const STRIPE_SIGNATURE_TOLERANCE_SECONDS = 300;

export type StripeSignatureInvalidReason =
  | 'missing_header'
  | 'malformed_header'
  | 'timestamp_out_of_tolerance'
  | 'signature_mismatch';

export type StripeSignatureResult =
  | { valid: true; timestamp: number }
  | { valid: false; reason: StripeSignatureInvalidReason };

/** Firma canónica de Stripe: HMAC-SHA256 de `${t}.${rawBody}` con el secreto del webhook. */
export function computeStripeSignature(
  rawBody: Buffer | string,
  timestamp: number | string,
  secret: string,
): string {
  return createHmac('sha256', secret)
    .update(`${timestamp}.`)
    .update(typeof rawBody === 'string' ? Buffer.from(rawBody, 'utf8') : rawBody)
    .digest('hex');
}

export interface VerifyStripeSignatureOptions {
  toleranceSeconds?: number;
  /** Marca de tiempo actual en segundos (inyectable para pruebas). */
  now?: number;
}

/**
 * Verifica la cabecera `stripe-signature` (`t=...,v1=...`, admite varios v1)
 * contra el cuerpo crudo de la petición. Comparación en tiempo constante y
 * tolerancia de 300 segundos por defecto.
 */
export function verifyStripeSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined | null,
  secret: string,
  options: VerifyStripeSignatureOptions = {},
): StripeSignatureResult {
  const tolerance = options.toleranceSeconds ?? STRIPE_SIGNATURE_TOLERANCE_SECONDS;
  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (!secret) return { valid: false, reason: 'malformed_header' };
  if (!signatureHeader) return { valid: false, reason: 'missing_header' };

  const parts = signatureHeader
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of parts) {
    const separator = part.indexOf('=');
    if (separator <= 0) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key === 't') {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) timestamp = parsed;
    } else if (key === 'v1') {
      signatures.push(value);
    }
  }

  if (timestamp === null || signatures.length === 0) {
    return { valid: false, reason: 'malformed_header' };
  }
  if (Math.abs(now - timestamp) > tolerance) {
    return { valid: false, reason: 'timestamp_out_of_tolerance' };
  }

  const expected = Buffer.from(computeStripeSignature(rawBody, timestamp, secret), 'utf8');
  for (const signature of signatures) {
    const candidate = Buffer.from(signature, 'utf8');
    if (candidate.length === expected.length && timingSafeEqual(candidate, expected)) {
      return { valid: true, timestamp };
    }
  }
  return { valid: false, reason: 'signature_mismatch' };
}

export interface StripeCheckoutSession {
  id?: string;
  client_reference_id?: string | null;
  payment_status?: string | null;
  payment_intent?: string | { id?: string } | null;
  metadata?: Record<string, string> | null;
}

export interface StripeEvent {
  id?: string;
  type?: string;
  data?: { object?: StripeCheckoutSession };
}

export interface PaidOrderUpdate {
  orderNumber: string;
  paymentReference: string;
  eventId?: string;
  eventType: string;
}

/**
 * Extrae la actualización de pedido pagado de un evento de Stripe.
 * Devuelve `null` si el evento no es un pago completado o no trae referencia.
 */
export function extractPaidOrderUpdate(event: unknown): PaidOrderUpdate | null {
  if (!event || typeof event !== 'object') return null;
  const stripeEvent = event as StripeEvent;
  if (
    stripeEvent.type !== 'checkout.session.completed' &&
    stripeEvent.type !== 'checkout.session.async_payment_succeeded'
  ) {
    return null;
  }
  const session = stripeEvent.data?.object;
  if (!session || typeof session !== 'object') return null;
  if (stripeEvent.type === 'checkout.session.completed' && session.payment_status !== 'paid') {
    return null;
  }
  if (
    stripeEvent.type === 'checkout.session.async_payment_succeeded' &&
    session.payment_status &&
    session.payment_status !== 'paid'
  ) {
    return null;
  }
  const orderNumber =
    typeof session.client_reference_id === 'string' ? session.client_reference_id.trim() : '';
  if (!orderNumber) return null;
  const intent =
    typeof session.payment_intent === 'string'
      ? session.payment_intent
      : typeof session.payment_intent?.id === 'string'
        ? session.payment_intent.id
        : '';
  const paymentReference = intent || (typeof session.id === 'string' ? session.id : '');
  if (!paymentReference) return null;
  return {
    orderNumber,
    paymentReference: paymentReference.slice(0, 180),
    eventId: typeof stripeEvent.id === 'string' ? stripeEvent.id : undefined,
    eventType: stripeEvent.type,
  };
}
