import test from 'node:test';
import assert from 'node:assert/strict';
import { monthsSince, formatTenure } from '../js/tenure.js';

test('Оба месяца входят в стаж', () => {
  for (const [month, text] of [
    ['2025-11', '1 месяц'],
    ['2026-10', '1 год'],
    ['2026-12', '1 год 2 месяца'],
    ['2027-01', '1 год 3 месяца'],
  ]) {
    assert.equal(formatTenure(monthsSince('2025-11', new Date(month + '-01T12:00Z'))), text);
  }
});

test('Граница месяца по Москве', () => {
  assert.equal(monthsSince('2025-11', new Date('2026-12-31T20:59:59Z')), 14);
  assert.equal(monthsSince('2025-11', new Date('2026-12-31T21:00:00Z')), 15);
});

test('Склонения и нулевые части', () => {
  assert.equal(formatTenure(0), '');
  assert.equal(formatTenure(11), '11 месяцев');
  assert.equal(formatTenure(25), '2 года 1 месяц');
  for (const years of [11, 12, 13, 14, 111]) {
    assert.equal(formatTenure(12 * years), years + ' лет');
  }
  assert.equal(formatTenure(12 * 21 + 5), '21 год 5 месяцев');
});
