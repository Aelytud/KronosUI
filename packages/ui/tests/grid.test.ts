import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeCards, readingOrder } from '../src/lib/platform/grid.ts';

test('moving into a tile reserves the destination and preserves intentional gaps', () => {
  const cards = ['old','moving'].map(id => ({ id, x: 4, y: 8, w: 6, h: 3 }));
  const result = placeCards(cards, 12, { first: 'moving', gravity: false });
  assert.equal(result.get('moving')?.y, 8);
  assert.equal(result.get('old')?.y, 11);
  assert.equal(placeCards(cards, 12, { first: 'moving' }).get('moving')?.y, 0);
});

test('layouts remain in bounds and disjoint when the column count changes', () => {
  const cards = Array.from({ length: 32 }, (_, i) => ({
    id: String(i), x: i % 14, y: i % 4, w: i % 9 + 1, h: i % 6 + 1
  }));
  for (const columns of [1, 4, 8, 12]) {
    const slots = [...placeCards(cards, columns).values()].sort(readingOrder);
    assert.equal(slots.length, cards.length);
    for (const [i, a] of slots.entries()) {
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= columns);
      for (const b of slots.slice(i + 1)) {
        assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y);
      }
    }
  }
});
