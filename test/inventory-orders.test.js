'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

var lastUnitProducts = [
  { id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 },
  { id: 11, sku: 'SPC-001', name: 'Byadgi Kashmiri Chilli Powder 500g', stock: 4, reserved: 3 }
];

lastUnitProducts.forEach(function (fixture) {
  test('selling the last sellable unit of ' + fixture.sku + ' preserves reserved stock', function () {
    var product = Object.assign({}, fixture);
    var products = [product];
    var items = [{ id: product.id, qty: 1 }];

    assert.equal(inventory.getSellableStock(product), 1);
    assert.equal(inventory.check(products, [{ id: product.id, qty: 2 }]).ok, false);
    assert.deepEqual(inventory.check(products, items), { ok: true });

    inventory.reserve(products, items);

    assert.equal(product.stock, fixture.stock - 1);
    assert.equal(product.reserved, fixture.reserved);
    assert.equal(inventory.getSellableStock(product), 0);
    assert.equal(inventory.check(products, items).ok, false);
  });
});

test('stock checks use the combined quantity of repeated product lines', function () {
  var products = [{ id: 8, stock: 5, reserved: 2 }];

  assert.equal(inventory.check(products, [{ id: 8, qty: 2 }, { id: '8', qty: 2 }]).ok, false);
  assert.deepEqual(inventory.check(products, [{ id: 8, qty: 2 }, { id: 8, qty: 1 }]), { ok: true });
});

test('cancelling a pending order restores physical stock exactly once', function () {
  var db = {
    products: [
      { id: 6, stock: 1, reserved: 0 },
      { id: 4, stock: 22, reserved: 4 }
    ],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'khata',
      customerId: 1,
      total: 125,
      items: [{ id: 6, qty: 2 }, { id: 4, qty: '2' }]
    }],
    customers: [{ id: 1, totalBilled: 200, balance: 200 }]
  };

  var result = orders.cancel(db, '1007', 'Customer request');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(result.order.cancelReason, 'Customer request');
  assert.ok(result.order.cancelledAt);
  var expectedProducts = [
    { id: 6, stock: 3, reserved: 0 },
    { id: 4, stock: 24, reserved: 4 }
  ];
  assert.deepEqual(db.products, expectedProducts);
  assert.equal(db.customers[0].balance, 75);

  assert.equal(orders.cancel(db, '1007').ok, false);
  assert.deepEqual(db.products, expectedProducts);
  assert.equal(db.customers[0].balance, 75);
});
