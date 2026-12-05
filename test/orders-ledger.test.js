'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');
const store = require('../lib/store');

function sampleOrders() {
  return [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1005, date: '02/02/2022' },
    { id: 1006, date: '18/02/2022' },
    { id: 1008, date: '15/03/2022' }
  ];
}

function meeraDb() {
  return {
    nextSettlementId: 505,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('normalizeDateKey returns chronologically sortable keys for supported formats', function () {
  assert.equal(dates.normalizeDateKey('30/01/2022'), '2022-01-30');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
});

test('getFiscalYear supports stored and date-picker formats', function () {
  assert.equal(dates.getFiscalYear('30/01/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('orders.list returns newest orders first', function () {
  var result = orders.list({ orders: sampleOrders() });

  assert.deepEqual(result.map(function (order) { return order.id; }), [1008, 1006, 1005, 1004, 1001]);
});

test('orders.list filters an inclusive date range chronologically', function () {
  var result = orders.list({ orders: sampleOrders() }, {
    from: '2022-02-01',
    to: '2022-02-28'
  });

  assert.deepEqual(result.map(function (order) { return order.id; }), [1006, 1005]);
});

test('recordSettlement treats a request amount as a number', function () {
  var db = meeraDb();
  var result = ledger.recordSettlement(db, 1, '500', 'upi', 'Part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('recordSettlement rejects non-numeric settlement amounts', function () {
  var result = ledger.recordSettlement(meeraDb(), 1, 'not-a-number', 'cash', '');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
});

test('customer settlement route persists and audits the normalized amount', function (t) {
  var db = meeraDb();
  var originalRead = store.read;
  var originalWrite = store.write;
  var originalAppendAudit = store.appendAudit;
  var writtenDb = null;
  var audit = null;

  store.read = function () { return db; };
  store.write = function (value) { writtenDb = value; };
  store.appendAudit = function (value, action, details) {
    audit = { db: value, action: action, details: details };
  };

  t.after(function () {
    store.read = originalRead;
    store.write = originalWrite;
    store.appendAudit = originalAppendAudit;
  });

  var router = require('../routes/customers');
  var settleRoute = router.stack.filter(function (layer) {
    return layer.route && layer.route.path === '/customers/:id/settle';
  })[0];
  var handler = settleRoute.route.stack[0].handle;
  var statusCode = null;
  var responseBody = null;
  var req = { params: { id: '1' }, body: { amount: '500', mode: 'upi' } };
  var res = {
    status: function (code) {
      statusCode = code;
      return res;
    },
    json: function (body) {
      responseBody = body;
      return res;
    }
  };

  handler(req, res);

  assert.equal(statusCode, 201);
  assert.equal(responseBody.customer.totalSettled, 1700);
  assert.equal(responseBody.customer.balance, 732.01);
  assert.equal(writtenDb, db);
  assert.deepEqual(audit, {
    db: db,
    action: 'KHATA_SETTLEMENT',
    details: 'Meera Joshi settled ₹500 via UPI'
  });
});
