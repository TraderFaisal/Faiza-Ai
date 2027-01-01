import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeCentralMethodCode,
  mapBookOrderTypeToProductType,
  mapCentralStatusToBookOrderStatus,
  mapBookOrderStatusToCentralStatus,
  verifyStripeSessionMatch,
  type UnifiedProductType,
} from '../src/services/books/orderFinalizer.ts';

test('normalizeCentralMethodCode maps legacy Books strings to central AI Plan codes', () => {
  assert.equal(normalizeCentralMethodCode('manual_bkash'), 'BKASH');
  assert.equal(normalizeCentralMethodCode('bkash_send_money'), 'BKASH');
  assert.equal(normalizeCentralMethodCode('manual_nagad'), 'NAGAD');
  assert.equal(normalizeCentralMethodCode('manual_rocket'), 'ROCKET');
  assert.equal(normalizeCentralMethodCode('manual_bank'), 'BANK');
  assert.equal(normalizeCentralMethodCode('bank_transfer'), 'BANK');
  assert.equal(normalizeCentralMethodCode('manual_binance'), 'BINANCE');
  assert.equal(normalizeCentralMethodCode('manual_usdt'), 'USDT_TRC20');
  assert.equal(normalizeCentralMethodCode('usdt'), 'USDT_TRC20');
  assert.equal(normalizeCentralMethodCode('manual'), 'BKASH');
  assert.equal(normalizeCentralMethodCode('BKASH'), 'BKASH');
  assert.equal(normalizeCentralMethodCode('USDT_TRC20'), 'USDT_TRC20');
  assert.equal(normalizeCentralMethodCode('STRIPE'), 'STRIPE');
  assert.equal(normalizeCentralMethodCode(''), 'BKASH');
  assert.equal(normalizeCentralMethodCode(null), 'BKASH');
});

test('mapBookOrderTypeToProductType enforces strict isolation from AI_PLAN', () => {
  const mapped: UnifiedProductType[] = [
    mapBookOrderTypeToProductType('book'),
    mapBookOrderTypeToProductType('bundle'),
    mapBookOrderTypeToProductType('membership'),
    mapBookOrderTypeToProductType('gift'),
    mapBookOrderTypeToProductType(null),
    mapBookOrderTypeToProductType('unknown'),
  ];

  assert.deepEqual(mapped, ['BOOK', 'BUNDLE', 'MEMBERSHIP', 'GIFT', 'BOOK', 'BOOK']);
  for (const pt of mapped) {
    assert.notEqual(pt, 'AI_PLAN', 'Book order types must never map to AI_PLAN');
  }
});

test('payment status mappings round-trip cleanly between central and Books statuses', () => {
  const centralStatuses = ['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED'] as const;
  for (const cs of centralStatuses) {
    const bookStatus = mapCentralStatusToBookOrderStatus(cs);
    assert.equal(mapBookOrderStatusToCentralStatus(bookStatus), cs);
  }
});

test('verifyStripeSessionMatch rejects unpaid, wrong amount, wrong currency, and wrong reference', () => {
  assert.equal(
    verifyStripeSessionMatch({
      session: {
        payment_status: 'paid',
        amount_total: 49900,
        currency: 'bdt',
        client_reference_id: 'FZ-BK-1001',
      },
      expectedAmountCents: 49900,
      expectedCurrency: 'BDT',
      expectedReference: 'FZ-BK-1001',
    }).ok,
    true
  );

  assert.equal(
    verifyStripeSessionMatch({
      session: { payment_status: 'unpaid', amount_total: 49900, currency: 'bdt', client_reference_id: 'FZ-BK-1001' },
      expectedAmountCents: 49900,
      expectedCurrency: 'BDT',
      expectedReference: 'FZ-BK-1001',
    }).ok,
    false
  );

  assert.equal(
    verifyStripeSessionMatch({
      session: { payment_status: 'paid', amount_total: 100, currency: 'bdt', client_reference_id: 'FZ-BK-1001' },
      expectedAmountCents: 49900,
      expectedCurrency: 'BDT',
      expectedReference: 'FZ-BK-1001',
    }).ok,
    false
  );

  assert.equal(
    verifyStripeSessionMatch({
      session: { payment_status: 'paid', amount_total: 49900, currency: 'usd', client_reference_id: 'FZ-BK-1001' },
      expectedAmountCents: 49900,
      expectedCurrency: 'BDT',
      expectedReference: 'FZ-BK-1001',
    }).ok,
    false
  );

  assert.equal(
    verifyStripeSessionMatch({
      session: { payment_status: 'paid', amount_total: 49900, currency: 'bdt', client_reference_id: 'OTHER-REF' },
      expectedAmountCents: 49900,
      expectedCurrency: 'BDT',
      expectedReference: 'FZ-BK-1001',
    }).ok,
    false
  );
});
