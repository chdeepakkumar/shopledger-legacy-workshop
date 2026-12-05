'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, sku, hsn, price, qty) {
  return { name, sku, hsn, price, qty, gstRate: undefined };
}

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: order 1001 uses HSN GST slabs and matches checkout',
    order: {
      id: 1001,
      coupon: '',
      items: [
        line('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 2),
        line('Unpolished Toor Dal 1kg', 'GRN-002', '0713', 165, 2)
      ]
    },
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 },
    currentInvoice: {
      subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9,
      rates: [18, 5], lineTaxes: [50.4, 16.5]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: order 1002 applies SAVE10 to the pre-tax subtotal',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        line('Indrayani Basmati Rice 5kg', 'GRN-001', '1006', 640, 1),
        line('Cold-Pressed Sunflower Oil 1L', 'OIL-001', '1512', 190, 2)
      ]
    },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
    currentInvoice: {
      subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
      rates: [5, 5], lineTaxes: [28.8, 17.1]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: order 1004 applies the SAVE10 cap before tax',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [line('Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 1120, 2)]
    },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    currentInvoice: {
      subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
      rates: [5], lineTaxes: [104.5]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: order 1008 matches checkout when every item is 18%',
    order: {
      id: 1008,
      coupon: '',
      items: [
        line('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 1),
        line('Kokum Sherbet Concentrate 750ml', 'BEV-003', '2106', 180, 2)
      ]
    },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    currentInvoice: {
      subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
      rates: [18, 18], lineTaxes: [25.2, 64.8]
    }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const figures = invoice.computeInvoiceFigures(scenario.order);

    assert.deepEqual(
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
      scenario.checkout
    );
    assert.deepEqual(
      {
        subtotal: figures.subtotal,
        discount: figures.discount,
        tax: figures.tax,
        cgst: figures.cgst,
        sgst: figures.sgst,
        total: figures.total,
        rates: figures.rows.map(row => row.gstPercent),
        lineTaxes: figures.rows.map(row => row.lineTax)
      },
      scenario.currentInvoice
    );
  });
}

for (const scenario of cases) {
  test(`FIXED BEHAVIOUR: invoice matches checkout for order ${scenario.order.id}`, () => {
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const figures = invoice.computeInvoiceFigures(scenario.order);

    assert.deepEqual(
      {
        subtotal: figures.subtotal,
        discount: figures.discount,
        tax: figures.tax,
        total: figures.total
      },
      {
        subtotal: checkout.subtotal,
        discount: checkout.discount,
        tax: checkout.tax,
        total: checkout.total
      }
    );
    assert.deepEqual(
      figures.rows.map(row => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkout.lines.map(line => ({ gstPercent: line.gstPercent, lineTax: line.tax }))
    );
  });
}
