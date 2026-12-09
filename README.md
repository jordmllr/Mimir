# Overview
Mimir is a learning app for self-regulated learning.

# Components
## Problem Based
Everything is a problem or exercise. They are designed to take less than some upper bound of time to answer. To start this will be 10s.

## Probabilistic Knowledge modelling


## Spaced Review
contained algorithm for scheduling review. The algorithm's only job is to schedule problems for re-engagement

# Local prototype

This is a local-only React and Vite skeleton. It lets you create a prompt and
your own answer, reveal the answer during review, and mark it right or wrong. Cards
are stored in your browser's local storage; clearing browser data or switching
browsers will not preserve them. There are no accounts, server, or AI calls yet.

## Run locally

Install Node.js 20.19+ or 22.12+, then run:

```sh
npm install
npm run dev
```

Open the local address printed by Vite. Run `npm test` for the scheduling and
storage tests, or `npm run build` to create a production build in `dist`.

## Current review behavior

New cards are due immediately. A review starts when the prompt appears. Reveal
the answer within 10 seconds and mark it **Right** or **Wrong**. The app records
the time until the reveal, not the time spent marking correctness. At 10 seconds,
the answer is revealed automatically and the review is recorded as wrong with a
10-second timeout. Each result, including correctness, latency, and timeout status,
is saved locally with the card.

Wrong answers and timeouts are scheduled for 10 minutes later; right answers
for one day later. These are deliberately simple fixed intervals, not a
calibrated spaced-repetition algorithm, and latency does not yet affect the
schedule. Due cards are checked while the app is open and when navigating.
Existing cards remain available; reviews from the earlier prototype have no
latency or correctness history to recover.

Correctness is currently self-reported after revealing the answer. A future
assessment layer can transform a learner's prompt into an interactive, targeted
exercise and assess correctness; this prototype does not generate content or
connect to an AI provider.
