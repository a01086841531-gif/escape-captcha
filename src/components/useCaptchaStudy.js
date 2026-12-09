import { useEffect, useRef, useState } from 'react';

function startSession() {
  return {
    startedAt: performance.now(),
    previousMove: null,
    features: {
      mouseMoves: 0, mouseDistance: 0, movingMs: 0,
      mousePresses: 0, touchPresses: 0, penPresses: 0,
      clicks: 0, keyboardClicks: 0, firstClickMs: null,
    },
  };
}

export default function useCaptchaStudy(simplified, puzzle) {
  const variant = simplified ? 'accessible' : 'standard';
  const enabled = process.env.NEXT_PUBLIC_CAPTCHA_STUDY === (simplified ? 'accessible' : '1');
  const [consented, setConsented] = useState(false);
  const session = useRef(null);
  useEffect(() => {
    session.current = startSession();
    return () => { session.current = null; };
  }, []);

  function setConsent(accepted) {
    if (accepted && enabled) session.current = startSession();
    setConsented(accepted);
  }

  function finish(outcome, attempts) {
    const current = session.current;
    if (!current) return;
    session.current = null;
    const counts = current.features;
    const features = {
      ...counts,
      elapsedMs: Math.round(performance.now() - current.startedAt),
      movingMs: Math.round(counts.movingMs),
      mouseDistance: Math.round(counts.mouseDistance),
    };
    if (enabled && consented) {
      void fetch('/api/captcha-study', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variant, puzzle, outcome, attempts, features }),
        keepalive: true,
      }).catch(() => {});
    }
    return features;
  }

  const events = {
    onPointerMoveCapture(event) {
      const current = session.current;
      if (!current || !event.isTrusted || event.pointerType !== 'mouse') return;
      const now = performance.now();
      const prev = current.previousMove;
      if (prev && now - prev.time < 16) return;
      current.previousMove = { x: event.clientX, y: event.clientY, time: now };
      current.features.mouseMoves += 1;
      if (!prev || now - prev.time > 250) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const reference = Math.hypot(rect.width, rect.height);
      if (!reference) return;
      current.features.mouseDistance += 1000 * Math.hypot(event.clientX - prev.x, event.clientY - prev.y) / reference;
      current.features.movingMs += now - prev.time;
    },
    onPointerLeave() {
      if (session.current) session.current.previousMove = null;
    },
    onPointerDownCapture(event) {
      const current = session.current;
      if (!current || !event.isTrusted) return;
      if (event.pointerType === 'mouse') current.features.mousePresses += 1;
      if (event.pointerType === 'touch') current.features.touchPresses += 1;
      if (event.pointerType === 'pen') current.features.penPresses += 1;
    },
    onClickCapture(event) {
      const current = session.current;
      if (!current || !event.isTrusted) return;
      current.features.clicks += 1;
      if (event.detail === 0) current.features.keyboardClicks += 1;
      current.features.firstClickMs ??= Math.round(performance.now() - current.startedAt);
    },
  };

  return { enabled, consented, setConsent, finish, events };
}
