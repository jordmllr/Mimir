import test from 'node:test';
import assert from 'node:assert/strict';
import { createCard, isDue, RIGHT_INTERVAL_MS, scheduleCard, TIME_LIMIT_MS, WRONG_INTERVAL_MS } from './review.js';
import { loadCards, saveCards } from './storage.js';

test('creates a trimmed card due immediately', () => {
  const card = createCard({ prompt: '  Why? ', answer: ' Because. ' }, 1000);
  assert.equal(card.prompt, 'Why?');
  assert.equal(card.answer, 'Because.');
  assert.deepEqual(card.reviews, []);
  assert.ok(isDue(card, 1000));
  assert.throws(() => createCard({ prompt: ' ', answer: 'answer' }), /required/);
});

test('records correctness, latency and timeout while scheduling', () => {
  const card = createCard({ prompt: 'Question', answer: 'Answer' }, 1000);
  for (const [result, interval] of [
    [{ correct: true, latencyMs: 1250, timedOut: false }, RIGHT_INTERVAL_MS],
    [{ correct: false, latencyMs: 9999, timedOut: false }, WRONG_INTERVAL_MS],
    [{ correct: false, latencyMs: TIME_LIMIT_MS, timedOut: true }, WRONG_INTERVAL_MS],
  ]) {
    const updated = scheduleCard(card, result, 2000);
    assert.equal(updated.dueAt, 2000 + interval);
    assert.equal(updated.lastReviewedAt, 2000);
    assert.equal(updated.reviewCount, 1);
    assert.deepEqual(updated.reviews, [{ ...result, reviewedAt: 2000 }]);
    assert.equal(isDue(updated, updated.dueAt - 1), false);
    assert.equal(isDue(updated, updated.dueAt), true);
  }
  assert.equal(card.reviewCount, 0);
  for (const result of [
    { correct: true, latencyMs: 10000, timedOut: true },
    { correct: false, latencyMs: 10000, timedOut: false },
    { correct: false, latencyMs: -1, timedOut: false },
    { correct: false, latencyMs: 2, timedOut: true },
  ]) assert.throws(() => scheduleCard(card, result), /Invalid/);
});

test('preserves older cards and appends new review history', () => {
  const card = createCard({ prompt: 'Question', answer: 'Answer' }, 1000);
  delete card.reviews;
  const updated = scheduleCard(card, { correct: true, latencyMs: 300, timedOut: false }, 2000);
  assert.equal(updated.reviews.length, 1);
});

test('local storage round-trips cards and rejects invalid data', () => {
  const data = new Map();
  const storage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
  assert.deepEqual(loadCards(storage), []);
  const cards = [scheduleCard(createCard({ prompt: 'Question', answer: 'Answer' }, 1000), { correct: false, latencyMs: 10000, timedOut: true }, 2000)];
  saveCards(cards, storage);
  assert.deepEqual(loadCards(storage), cards);
  const oldCard = { ...cards[0] };
  delete oldCard.reviews;
  saveCards([oldCard], storage);
  assert.deepEqual(loadCards(storage), [oldCard]);
  data.set('mimir.cards.v1', '[{}]');
  assert.throws(() => loadCards(storage), /unexpected format/);
  data.set('mimir.cards.v1', '{');
  assert.throws(() => loadCards(storage), SyntaxError);
});
