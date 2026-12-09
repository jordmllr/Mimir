import React, { useEffect, useRef, useState } from 'react';
import { createCard, isDue, scheduleCard, TIME_LIMIT_MS } from './review.js';
import { loadCards, saveCards } from './storage.js';

function Review({ card, onRecord, onContinue }) {
  const [phase, setPhase] = useState('question');
  const [remaining, setRemaining] = useState(TIME_LIMIT_MS);
  const [latency, setLatency] = useState(null);
  const [timeoutSaved, setTimeoutSaved] = useState(false);
  const start = useRef(null);
  const finished = useRef(false);
  const recordRef = useRef(onRecord);
  recordRef.current = onRecord;

  function recordTimeout() {
    return recordRef.current(card, { correct: false, latencyMs: TIME_LIMIT_MS, timedOut: true });
  }

  useEffect(() => {
    if (start.current === null) start.current = performance.now();
    function tick() {
      if (finished.current) return;
      const elapsed = performance.now() - start.current;
      setRemaining(Math.max(0, TIME_LIMIT_MS - elapsed));
      if (elapsed >= TIME_LIMIT_MS) {
        finished.current = true;
        setLatency(TIME_LIMIT_MS);
        setPhase('timeout');
        setTimeoutSaved(recordTimeout());
      }
    }
    const timer = setInterval(tick, 100);
    return () => clearInterval(timer);
  }, []);

  function reveal() {
    if (finished.current) return;
    const elapsed = performance.now() - start.current;
    finished.current = true;
    if (elapsed >= TIME_LIMIT_MS) {
      setLatency(TIME_LIMIT_MS);
      setPhase('timeout');
      setTimeoutSaved(recordTimeout());
    } else {
      setLatency(Math.floor(Math.max(0, elapsed)));
      setPhase('answer');
    }
  }

  function grade(correct) {
    if (onRecord(card, { correct, latencyMs: latency, timedOut: false })) onContinue();
  }

  return <section className="task review" aria-labelledby="question">
    <div className="review-meta"><span>Recall</span><span>{phase === 'question' ? `${Math.ceil(remaining / 1000)}s` : phase === 'timeout' ? '10s · timed out' : `${(latency / 1000).toFixed(1)}s`}</span></div>
    <h1 id="question">{card.prompt}</h1>
    {phase === 'question' && <><p className="hint">Think of your answer, then reveal it.</p><button className="action" onClick={reveal}>Reveal answer <span aria-hidden="true">↗</span></button></>}
    {phase !== 'question' && <div className="answer" aria-live="polite"><span className="label">Answer</span><p>{card.answer}</p></div>}
    {phase === 'answer' && <div className="grading"><p className="hint">Did you get it right?</p><div className="choices"><button onClick={() => grade(false)}>Wrong</button><button onClick={() => grade(true)}>Right</button></div></div>}
    {phase === 'timeout' && <div className="grading"><p className="hint">{timeoutSaved ? 'Time’s up. This was recorded as wrong.' : 'Time’s up. Your result could not be saved.'}</p><button className="action" onClick={() => {
      if (timeoutSaved || recordTimeout()) onContinue();
    }}>{timeoutSaved ? 'Continue' : 'Retry saving'} <span aria-hidden="true">↗</span></button></div>}
  </section>;
}

function App() {
  const [initial] = useState(() => {
    try {
      return { cards: loadCards(), error: '' };
    } catch (error) {
      return { cards: [], error: `Could not load your saved cards: ${error.message}` };
    }
  });
  const [cards, setCards] = useState(initial.cards);
  const cardsRef = useRef(initial.cards);
  const [storageError, setStorageError] = useState(initial.error);
  const [screen, setScreen] = useState('home');
  const [activeCard, setActiveCard] = useState(null);
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [formError, setFormError] = useState('');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const dueCards = cards.filter((card) => isDue(card, now)).sort((a, b) => a.dueAt - b.dueAt);

  function updateCards(nextCards) {
    if (initial.error) return false;
    try {
      saveCards(nextCards);
      cardsRef.current = nextCards;
      setCards(nextCards);
      setStorageError('');
      return true;
    } catch (error) {
      setStorageError(`Could not save your cards: ${error.message}`);
      return false;
    }
  }

  function handleCreate(event) {
    event.preventDefault();
    try {
      const card = createCard({ prompt, answer });
      if (updateCards([card, ...cardsRef.current])) {
        setPrompt('');
        setAnswer('');
        setFormError('');
        setNow(Date.now());
        setScreen('home');
      }
    } catch (error) {
      setFormError(error.message);
    }
  }

  function recordReview(card, result) {
    try {
      const current = cardsRef.current.find((item) => item.id === card.id);
      if (!current) throw new Error('The review card could not be found.');
      const updated = scheduleCard(current, result);
      return updateCards(cardsRef.current.map((item) => item.id === card.id ? updated : item));
    } catch (error) {
      setStorageError(`Could not record your review: ${error.message}`);
      return false;
    }
  }

  function continueReview() {
    const time = Date.now();
    const next = cardsRef.current.filter((card) => isDue(card, time)).sort((a, b) => a.dueAt - b.dueAt)[0];
    setNow(time);
    setActiveCard(next ?? null);
    if (!next) setScreen('home');
  }

  function startReview() {
    const time = Date.now();
    const next = cardsRef.current.filter((card) => isDue(card, time)).sort((a, b) => a.dueAt - b.dueAt)[0];
    setNow(time);
    if (next) {
      setActiveCard(next);
      setScreen('review');
    }
  }

  return <div className="app">
    <header className="header">{screen === 'review' ? <span className="wordmark">mimir<span>.</span></span> : <button className="wordmark" onClick={() => { setNow(Date.now()); setScreen('home'); }}>mimir<span>.</span></button>}
      {screen !== 'review' && <nav aria-label="Navigation"><button onClick={() => setScreen('home')}>Home</button><button onClick={() => setScreen('library')}>Library</button></nav>}
    </header>
    <main>
      {storageError && <p className="error" role="alert">{storageError}{initial.error && ' Your saved data has not been overwritten.'}</p>}
      {screen === 'home' && <section className="task">
        {dueCards.length > 0
          ? <><span className="label">Ready when you are</span><h1>Something to remember.</h1><p className="hint">{dueCards.length} {dueCards.length === 1 ? 'review' : 'reviews'} ready · 10 seconds each</p><button className="action" onClick={startReview}>Start review <span aria-hidden="true">↗</span></button><button className="secondary" onClick={() => setScreen('create')}>Add an idea</button></>
          : <><span className="label">{cards.length ? 'All caught up' : 'A space for what matters'}</span><h1>What do you want to remember?</h1><p className="hint">{cards.length ? 'Nothing to review right now.' : 'Start with one idea you want to keep.'}</p><button className="action" onClick={() => setScreen('create')}>Add an idea <span aria-hidden="true">↗</span></button></>}
      </section>}
      {screen === 'create' && <section className="task"><span className="label">A new idea</span><h1>What do you want to remember?</h1>
        <form onSubmit={handleCreate} className="create-form"><label htmlFor="prompt">Prompt</label><textarea id="prompt" placeholder="What do you want to recall?" value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={500} required autoFocus /><label htmlFor="answer">Answer</label><textarea id="answer" placeholder="In your own words..." value={answer} onChange={(event) => setAnswer(event.target.value)} maxLength={2000} required />
          {formError && <p className="error" role="alert">{formError}</p>}<div className="form-actions"><button className="action" disabled={Boolean(initial.error)} type="submit">Save idea <span aria-hidden="true">↗</span></button><button type="button" className="secondary" onClick={() => setScreen('home')}>Cancel</button></div>
        </form></section>}
      {screen === 'review' && activeCard && <Review key={activeCard.id} card={activeCard} onRecord={recordReview} onContinue={continueReview} />}
      {screen === 'library' && <section className="task library"><span className="label">Your ideas</span><h1>Library.</h1>{cards.length ? <div className="library-list">{cards.map((card) => <article key={card.id}><h2>{card.prompt}</h2><p>{card.answer}</p><span>{isDue(card, now) ? 'Ready to review' : `Next review ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(card.dueAt)}`}</span></article>)}</div> : <p className="hint">No ideas yet.</p>}<button className="action" onClick={() => setScreen('create')}>Add an idea <span aria-hidden="true">↗</span></button></section>}
    </main>
  </div>;
}

export default App;
