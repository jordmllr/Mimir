export const TIME_LIMIT_MS = 10_000;
export const WRONG_INTERVAL_MS = 10 * 60 * 1000;
export const RIGHT_INTERVAL_MS = 24 * 60 * 60 * 1000;

export function createCard({ prompt, answer }, now = Date.now()) {
  const cleanPrompt = prompt.trim();
  const cleanAnswer = answer.trim();
  if (!cleanPrompt || !cleanAnswer) {
    throw new Error('A prompt and an answer are required.');
  }

  return {
    id: crypto.randomUUID(),
    prompt: cleanPrompt,
    answer: cleanAnswer,
    createdAt: now,
    dueAt: now,
    reviewCount: 0,
    lastReviewedAt: null,
    reviews: [],
  };
}

export function scheduleCard(card, { correct, latencyMs, timedOut }, now = Date.now()) {
  if (typeof correct !== 'boolean' || typeof timedOut !== 'boolean'
    || !Number.isFinite(latencyMs) || latencyMs < 0 || latencyMs > TIME_LIMIT_MS
    || (timedOut && (correct || latencyMs !== TIME_LIMIT_MS))
    || (!timedOut && latencyMs >= TIME_LIMIT_MS)) {
    throw new Error('Invalid review result.');
  }

  return {
    ...card,
    dueAt: now + (correct ? RIGHT_INTERVAL_MS : WRONG_INTERVAL_MS),
    lastReviewedAt: now,
    reviewCount: card.reviewCount + 1,
    reviews: [...(card.reviews ?? []), { correct, latencyMs, timedOut, reviewedAt: now }],
  };
}

export function isDue(card, now = Date.now()) {
  return card.dueAt <= now;
}
