import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stepValue } from '../src/lib/platform/step.ts';

test('steps land on multiples, whatever the minimum is', () => {
  const half = { step: '0.5', min: '0.25' };
  assert.equal(stepValue(12, 1, half), 12.5);
  assert.equal(stepValue('12.5', -1, half), 12);
  assert.equal(stepValue(0.25, 1, half), 0.5);
  assert.equal(stepValue(9.6, 1, half), 10);
  assert.equal(stepValue(9.6, -1, half), 9.5);
});

test('steps stay within min and max', () => {
  assert.equal(stepValue(0.5, -1, { step: 0.5, min: 0.25 }), 0.25);
  assert.equal(stepValue(0.25, -1, { step: 0.5, min: 0.25 }), 0.25);
  assert.equal(stepValue(10, 1, { max: 10 }), 10);
});

test('empty fields, step any and decimals', () => {
  assert.equal(stepValue('', 1, { min: 5 }), 5);
  assert.equal(stepValue('', -1, {}), 0);
  assert.equal(stepValue(3, 1, { step: 'any' }), 4);
  assert.equal(stepValue(0.2, 1, { step: 0.1 }), 0.3);
});
