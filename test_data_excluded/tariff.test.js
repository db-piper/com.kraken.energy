const test = require('node:test');
const assert = require('node:assert/strict');
const DataExtractor = require('../modules/dataExtractor');

const start = '2026-09-25T23:00:00Z';
const change = '2026-09-26T00:30:00Z';
const end = '2026-09-26T04:30:00Z';

function extract(at, unitRates) {
  const tariff = { __typename: 'HalfHourlyTariff', isExport: false, unitRates };
  const meterPoint = { agreements: [{ tariff }] };
  const account = { electricityAgreements: [{ meterPoint }] };
  return DataExtractor.extractTariffData(Date.parse(at), false, { data: { account } }, 'Europe/London');
}

test('a missing end stops at the next distinct start, even out of order', () => {
  const rates = [
    { validFrom: start, validTo: null, value: 28 },
    { validFrom: end, validTo: null, value: 27 },
    { validFrom: start, validTo: null, value: 29 },
    { validFrom: change, validTo: end, value: 7 }
  ];
  const current = extract(start, rates);
  assert.equal(current.unitRate, 28);
  assert.equal(current.slotEnd, change);
  assert.equal(current.slotEndShort, '26/09 01:30');
  assert.equal(current.nextUnitPrice, 7);
  assert.equal(current.nextSlotEnd, end);

  const next = extract(change, rates);
  assert.equal(next.unitRate, 7);
  assert.equal(next.nextUnitPrice, 27);
  assert.equal(next.nextSlotEndShort, null);
  assert.equal(rates[0].validTo, null);
});

test('a lone open rate has no known end or next price', () => {
  const current = extract(change, [{ validFrom: start, validTo: null, value: 28 }]);
  assert.equal(current.slotStart, start);
  assert.equal(current.slotEnd, null);
  assert.equal(current.slotEndShort, null);
  assert.equal(current.nextUnitPrice, null);
  assert.equal(current.nextSlotEndShort, null);
});

test('an explicit end is not stretched across a gap', () => {
  const current = extract(start, [
    { validFrom: start, validTo: change, value: 28 },
    { validFrom: end, validTo: null, value: 0 }
  ]);
  assert.equal(current.slotEnd, change);
  assert.equal(current.nextUnitPrice, null);
});

test('a past open rate does not come back after its successor expires', () => {
  const current = extract(end, [
    { validFrom: start, validTo: null, value: 28 },
    { validFrom: change, validTo: end, value: 7 }
  ]);
  assert.equal(current.present, false);
});
