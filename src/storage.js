import { TIME_LIMIT_MS } from './review.js';

const STORAGE_KEY = 'mimir.cards.v1';

function isReview(review) {
  return review && typeof review === 'object'
    && typeof review.correct === 'boolean'
    && typeof review.timedOut === 'boolean'
    && Number.isFinite(review.latencyMs)
    && review.latencyMs >= 0
    && review.latencyMs <= TIME_LIMIT_MS
    && Number.isFinite(review.reviewedAt)
    && (review.timedOut
      ? !review.correct && review.latencyMs === TIME_LIMIT_MS
      : review.latencyMs < TIME_LIMIT_MS);
}

function isCard(card) {
  return card && typeof card === 'object'
    && typeof card.id === 'string'
    && typeof card.prompt === 'string'
    && typeof card.answer === 'string'
    && Number.isFinite(card.createdAt)
    && Number.isFinite(card.dueAt)
    && Number.isInteger(card.reviewCount)
    && card.reviewCount >= 0
    && (card.lastReviewedAt === null || Number.isFinite(card.lastReviewedAt))
    && (card.reviews === undefined || (Array.isArray(card.reviews) && card.reviews.every(isReview)));
}

export function loadCards(storage = localStorage) {
  const saved = storage.getItem(STORAGE_KEY);
  if (saved === null) return [];
  const cards = JSON.parse(saved);
  if (!Array.isArray(cards) || !cards.every(isCard)) {
    throw new Error('Saved review data has an unexpected format.');
  }
  return cards;
}

export function saveCards(cards, storage = localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify(cards));
}
