import { useCallback, useRef, useState } from 'react';

const enabled = process.env.NEXT_PUBLIC_LOGIN_STUDY === '1';

export default function useLoginStudy() {
  const [consented, setConsented] = useState(false);
  const session = useRef(null);

  const setConsent = useCallback((accepted) => {
    session.current = accepted ? {
      startedAt: performance.now(),
      focusedFields: new Set(),
      features: {
        firstClickMs: null,
        clicks: 0,
        mousePresses: 0,
        touchPresses: 0,
        penPresses: 0,
        fieldFocuses: 0,
        fieldRevisits: 0,
        invalidFields: 0,
      },
    } : null;
    setConsented(accepted);
  }, []);

  const submit = useCallback(async () => {
    if (!session.current) return 'additional-verification';
    const { startedAt, features: counts } = session.current;
    const features = {
      ...counts,
      elapsedMs: Math.round(performance.now() - startedAt),
    };
    setConsent(false);
    const options = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(features),
    };
    if (enabled) {
      void fetch('/api/login-study', { ...options, keepalive: true }).catch(() => {});
    }
    const response = await fetch('/api/login-captcha', {
      ...options,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Login classification unavailable');
    const { challenge } = await response.json();
    return ['escape-room', 'accessible-escape-room'].includes(challenge) ? challenge : 'additional-verification';
  }, [setConsent]);

  const formEvents = {
    onClickCapture(event) {
      const current = session.current;
      if (!current || !event.isTrusted) return;
      current.features.clicks += 1;
      current.features.firstClickMs ??= Math.round(performance.now() - current.startedAt);
    },
    onPointerDownCapture(event) {
      const current = session.current;
      if (!current || !event.isTrusted) return;
      if (event.pointerType === 'mouse') current.features.mousePresses += 1;
      if (event.pointerType === 'touch') current.features.touchPresses += 1;
      if (event.pointerType === 'pen') current.features.penPresses += 1;
    },
    onFocusCapture(event) {
      const current = session.current;
      const field = event.target.id;
      if (!current || !event.isTrusted || !['login-email', 'login-password'].includes(field)) return;
      current.features.fieldFocuses += 1;
      if (current.focusedFields.has(field)) current.features.fieldRevisits += 1;
      current.focusedFields.add(field);
    },
    onInvalidCapture(event) {
      if (session.current && event.isTrusted) session.current.features.invalidFields += 1;
    },
  };

  return { enabled, consented, setConsent, submit, formEvents };
}
