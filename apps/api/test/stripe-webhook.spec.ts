import {
  computeStripeSignature,
  extractPaidOrderUpdate,
  verifyStripeSignature,
} from '../src/public/stripe-webhook';

const SECRET = 'whsec_test_secret_123';
const NOW = 1_800_000_000;

function signedHeader(payload: Buffer | string, timestamp: number, secret = SECRET): string {
  const signature = computeStripeSignature(payload, timestamp, secret);
  return `t=${timestamp},v1=${signature}`;
}

const payload = Buffer.from(
  JSON.stringify({
    id: 'evt_1',
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_test_1',
        client_reference_id: 'WEB-TEST-123',
        payment_status: 'paid',
        payment_intent: 'pi_test_123',
      },
    },
  }),
);

describe('verifyStripeSignature', () => {
  it('acepta una firma válida dentro de la tolerancia', () => {
    const result = verifyStripeSignature(payload, signedHeader(payload, NOW), SECRET, { now: NOW });
    expect(result).toEqual({ valid: true, timestamp: NOW });
  });

  it('acepta si alguno de varios v1 coincide', () => {
    const valid = computeStripeSignature(payload, NOW, SECRET);
    const header = `t=${NOW},v1=${'0'.repeat(64)},v1=${valid}`;
    expect(verifyStripeSignature(payload, header, SECRET, { now: NOW }).valid).toBe(true);
  });

  it('rechaza si el cuerpo fue alterado', () => {
    const header = signedHeader(payload, NOW);
    const tampered = Buffer.from(payload.toString('utf8').replace('WEB-TEST-123', 'WEB-OTRO-999'));
    const result = verifyStripeSignature(tampered, header, SECRET, { now: NOW });
    expect(result).toEqual({ valid: false, reason: 'signature_mismatch' });
  });

  it('rechaza una firma generada con otro secreto', () => {
    const header = signedHeader(payload, NOW, 'whsec_otro');
    const result = verifyStripeSignature(payload, header, SECRET, { now: NOW });
    expect(result).toEqual({ valid: false, reason: 'signature_mismatch' });
  });

  it('rechaza timestamps fuera de la tolerancia de 300 segundos', () => {
    const oldHeader = signedHeader(payload, NOW - 301);
    expect(verifyStripeSignature(payload, oldHeader, SECRET, { now: NOW })).toEqual({
      valid: false,
      reason: 'timestamp_out_of_tolerance',
    });

    const oldWithin = signedHeader(payload, NOW - 300);
    expect(verifyStripeSignature(payload, oldWithin, SECRET, { now: NOW }).valid).toBe(true);

    const futureHeader = signedHeader(payload, NOW + 301);
    expect(verifyStripeSignature(payload, futureHeader, SECRET, { now: NOW })).toEqual({
      valid: false,
      reason: 'timestamp_out_of_tolerance',
    });
  });

  it('rechaza cabeceras ausentes o mal formadas', () => {
    expect(verifyStripeSignature(payload, undefined, SECRET, { now: NOW })).toEqual({
      valid: false,
      reason: 'missing_header',
    });
    expect(verifyStripeSignature(payload, '', SECRET, { now: NOW })).toEqual({
      valid: false,
      reason: 'missing_header',
    });
    expect(verifyStripeSignature(payload, `t=${NOW}`, SECRET, { now: NOW })).toEqual({
      valid: false,
      reason: 'malformed_header',
    });
    expect(verifyStripeSignature(payload, 'v1=abc', SECRET, { now: NOW })).toEqual({
      valid: false,
      reason: 'malformed_header',
    });
    expect(verifyStripeSignature(payload, 't=abc,v1=def', SECRET, { now: NOW })).toEqual({
      valid: false,
      reason: 'malformed_header',
    });
  });

  it('rechaza una firma con longitud distinta sin lanzar errores', () => {
    const result = verifyStripeSignature(payload, `t=${NOW},v1=deadbeef`, SECRET, { now: NOW });
    expect(result).toEqual({ valid: false, reason: 'signature_mismatch' });
  });
});

describe('extractPaidOrderUpdate', () => {
  const event = (overrides: Record<string, unknown> = {}, type = 'checkout.session.completed') => ({
    id: 'evt_1',
    type,
    data: {
      object: {
        id: 'cs_test_1',
        client_reference_id: 'WEB-TEST-123',
        payment_status: 'paid',
        payment_intent: 'pi_test_123',
        ...overrides,
      },
    },
  });

  it('extrae la actualización de un checkout completado y pagado', () => {
    expect(extractPaidOrderUpdate(event())).toEqual({
      orderNumber: 'WEB-TEST-123',
      paymentReference: 'pi_test_123',
      eventId: 'evt_1',
      eventType: 'checkout.session.completed',
    });
  });

  it('ignora checkout completado con payment_status distinto de paid', () => {
    expect(extractPaidOrderUpdate(event({ payment_status: 'unpaid' }))).toBeNull();
    expect(extractPaidOrderUpdate(event({ payment_status: 'no_payment_required' }))).toBeNull();
  });

  it('acepta checkout.session.async_payment_succeeded', () => {
    const result = extractPaidOrderUpdate(event({}, 'checkout.session.async_payment_succeeded'));
    expect(result?.orderNumber).toBe('WEB-TEST-123');
    expect(result?.eventType).toBe('checkout.session.async_payment_succeeded');
  });

  it('ignora tipos de evento no relacionados', () => {
    expect(extractPaidOrderUpdate(event({}, 'payment_intent.created'))).toBeNull();
    expect(extractPaidOrderUpdate(null)).toBeNull();
    expect(extractPaidOrderUpdate('texto')).toBeNull();
  });

  it('usa payment_intent como objeto o session.id como respaldo', () => {
    expect(extractPaidOrderUpdate(event({ payment_intent: { id: 'pi_obj_1' } }))?.paymentReference).toBe(
      'pi_obj_1',
    );
    expect(extractPaidOrderUpdate(event({ payment_intent: null }))?.paymentReference).toBe('cs_test_1');
  });

  it('ignora eventos sin client_reference_id', () => {
    expect(extractPaidOrderUpdate(event({ client_reference_id: null }))).toBeNull();
    expect(extractPaidOrderUpdate(event({ client_reference_id: '   ' }))).toBeNull();
  });
});
