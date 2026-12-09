'use client';

import { useEffect, useRef, useState } from 'react';
import { Heart, Lightbulb, RotateCw, Square, Star, X } from 'lucide-react';
import styles from './EscapeRoom.module.css';
import useCaptchaStudy from './useCaptchaStudy';

const puzzles = [
  ['bottles', '술병의 비밀', '아버지는 항상 도수가 높은 술부터 마셨다.'],
  ['flashlight', '숨겨진 암호', '특정 빛을 비추면 보이지 않던 글자가 나타난다.'],
  ['letter', '찢어진 편지', '내 친구는 늘 편지 뒷면에 중요한 것을 적어 내게 보냈다.'],
  ['keys', '열쇠의 주인', '자물쇠를 열 수 있는 열쇠는 단 하나뿐이다.'],
];

const simplifiedClues = {
  bottles: '도수가 가장 높은 병의 번호를 입력하세요.',
  flashlight: '불을 켜고 벽에 나타난 숫자를 입력하세요.',
  letter: '편지 조각을 순서대로 놓고 뒤집어 암호를 확인하세요.',
  keys: '자물쇠에 보이는 모양과 손잡이 모양이 같은 열쇠를 누르세요.',
};

const keyMarks = [
  { value: 'heart', Shape: Heart, label: '하트' },
  { value: 'star', Shape: Star, label: '별' },
  { value: 'square', Shape: Square, label: '네모' },
];

function random(max) {
  return Math.floor(Math.random() * max);
}

function shuffle(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = random(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createChallenge(simplified) {
  const [type, title, clue] = puzzles[random(puzzles.length)];
  const challenge = { type, title, clue: simplified ? simplifiedClues[type] : clue };
  if (type === 'bottles') {
    const strengths = shuffle(simplified ? [10, 20, 30, 40, 50] : [12, 16, 19, 24, 32, 38, 43, 51]).slice(0, simplified ? 3 : 4);
    const ids = simplified ? [1, 2, 3] : shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const bottles = strengths.map((strength, i) => ({ id: ids[i], strength }));
    const ranked = [...bottles].sort((a, b) => b.strength - a.strength);
    return { ...challenge, bottles, answer: (simplified ? ranked.slice(0, 1) : ranked).map(({ id }) => id).join('') };
  }
  if (type === 'keys') {
    if (simplified) {
      const choices = shuffle(keyMarks);
      const target = choices[random(choices.length)];
      return { ...challenge, choices, target, answer: target.value };
    }
    const profiles = shuffle(['0132', '1302', '0213', '3102', '2031', '0321']).slice(0, 4);
    return { ...challenge, profiles, answer: profiles[random(profiles.length)] };
  }
  return {
    ...challenge,
    answer: Array.from({ length: simplified ? 2 : 4 }, () => random(10)).join(''),
    heights: Array.from({ length: 4 }, () => 22 + random(57)),
    pieces: shuffle(simplified ? [0, 1] : [0, 1, 2]).map((id) => ({ id, rotation: simplified ? 0 : 1 + random(3) })),
  };
}

function MarkedKeys({ challenge, onAnswer, feedback }) {
  const { choices, target } = challenge;
  const TargetShape = target.Shape;
  return (
    <div className={styles.simplePuzzle}>
      <div className={styles.simpleTarget}>
        <span>자물쇠</span>
        <TargetShape size={38} fill="currentColor" aria-hidden="true" />
        <span className={styles.srOnly}>{target.label}</span>
      </div>
      <div className={styles.simpleChoices}>
        {choices.map(({ value, label, Shape }) => (
          <button key={value} type="button" aria-label={`${label} 손잡이 열쇠`} onClick={() => onAnswer(value)}>
            <span className={styles.keyProfile} aria-hidden="true">
              <Shape className={styles.keyHandle} fill="currentColor" />
            </span>
          </button>
        ))}
      </div>
      {feedback && <p className={styles.feedback} role="status">{feedback}</p>}
    </div>
  );
}

function Bottles({ bottles, simplified }) {
  const [turned, setTurned] = useState({});
  if (simplified) {
    return (
      <ul className={`${styles.shelf} ${styles.numberedBottles}`}>
        {bottles.map(({ id, strength }) => (
          <li key={id}>
            <span className={styles.bottle} style={{ '--glass': '#453a25' }}>
              <strong className={styles.bottleLabel}>{strength}도</strong>
            </span>
            <strong>{id}번 병</strong>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className={styles.shelf}>
      {bottles.map(({ id, strength }, index) => (
        <button key={id} type="button" className={styles.bottleButton}
          aria-label={turned[id] ? `병 ${id}, 도수 ${strength}도, 다시 돌리기` : `병 ${id} 돌리기`}
          aria-pressed={Boolean(turned[id])}
          onClick={() => setTurned((current) => ({ ...current, [id]: !current[id] }))}>
          <span className={styles.bottle} data-turned={Boolean(turned[id])} style={{ '--glass': ['#584125', '#284943', '#53322f', '#34465a'][index] }}>
            <span className={styles.bottleLabel}>{turned[id] ? `${strength}°` : `Nº ${id}`}</span>
          </span>
          <span className={styles.itemCaption}><RotateCw size={14} /> 병 {id}</span>
        </button>
      ))}
    </div>
  );
}

function WallLight({ answer, lit, onToggle }) {
  return (
    <div className={styles.simplePuzzle}>
      <div className={`${styles.wall} ${styles.switchWall}`}>
        <div className={styles.switchLight} role="status">{lit && <strong>{answer}</strong>}</div>
      </div>
      <button className={styles.flipLetter} type="button" aria-pressed={lit} onClick={onToggle}>
        <Lightbulb size={22} /> {lit ? '불 끄기' : '불 켜기'}
      </button>
    </div>
  );
}

const LIGHT_STEPS = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] };
const clamp = (value) => Math.min(100, Math.max(0, value));

function Flashlight({ answer, heights }) {
  const [light, setLight] = useState({ x: 50, y: 93 });
  const [lit, setLit] = useState(false);
  const positions = [14, 38, 62, 86];
  function follow(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    setLit(true);
    setLight({ x: clamp(100 * (event.clientX - rect.left) / rect.width), y: clamp(100 * (event.clientY - rect.top) / rect.height) });
  }
  return (
    <div className={styles.wall} tabIndex={0} role="group" aria-label="파란빛으로 탐색하는 벽돌벽"
      onPointerMove={follow} onPointerDown={follow}
      onPointerLeave={() => setLit(false)}
      onKeyDown={(event) => {
        const step = LIGHT_STEPS[event.key];
        if (!step) return;
        event.preventDefault();
        setLit(true);
        setLight(({ x, y }) => ({ x: clamp(x + step[0]), y: clamp(y + step[1]) }));
      }}
      style={{ '--light-x': `${light.x}%`, '--light-y': `${light.y}%` }}>
      {lit && <div className={styles.blueLight} aria-hidden="true">
        {[...answer].map((digit, i) => (
          <span key={i} className={styles.wallDigit}
            style={{ left: `${positions[i]}%`, top: `${heights[i]}%` }}>{digit}</span>
        ))}
      </div>}
      <span className={styles.srOnly} role="status">
        {lit && [...answer].map((digit, i) => Math.abs(light.x - positions[i]) < 9 && Math.abs(light.y - heights[i]) < 12
          ? `${i + 1}번째 숫자 ${digit}` : '').filter(Boolean).join(', ')}
      </span>
    </div>
  );
}

function usePlacement(onDrop) {
  const [selected, setSelected] = useState(null);
  const [dragging, setDragging] = useState(null);
  const start = useRef(null);
  const skipClick = useRef(false);
  function bind(id) {
    return {
      'aria-pressed': selected === id,
      onClick(event) {
        if (skipClick.current && event.detail !== 0) {
          skipClick.current = false;
          return;
        }
        setSelected(id);
      },
      onPointerDown(event) {
        if (event.button !== 0) return;
        skipClick.current = false;
        start.current = { id, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove(event) {
        const origin = start.current;
        if (!origin || Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < 6) return;
        setDragging({ id, x: event.clientX, y: event.clientY });
      },
      onPointerUp(event) {
        const origin = start.current;
        start.current = null;
        setDragging(null);
        if (!origin || Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < 6) return;
        skipClick.current = true;
        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-placement]');
        if (target) {
          onDrop(id, Number(target.dataset.placement));
          setSelected(null);
        } else {
          setSelected(id);
        }
      },
      onPointerCancel() {
        start.current = null;
        setDragging(null);
      },
    };
  }
  function target(index) {
    return {
      'data-placement': index,
      onClick() {
        if (selected === null) return;
        onDrop(selected, index);
        setSelected(null);
      },
    };
  }
  return { bind, target, dragging };
}

const letterLines = ['오늘 나는', '강아지를', '산책시켰어'];
const shortLetterLines = ['오늘 나는', '강아지를 산책시켰어'];

function Letter({ challenge, onReady, simplified }) {
  const lines = simplified ? shortLetterLines : letterLines;
  const [pieces, setPieces] = useState(challenge.pieces);
  const [slots, setSlots] = useState(() => lines.map(() => null));
  const [message, setMessage] = useState('');
  const [showBack, setShowBack] = useState(false);
  const solved = slots.every((id, index) => id === index);
  const placement = usePlacement((id, index) => {
    if (id !== index || pieces.find((piece) => piece.id === id).rotation !== 0) {
      setMessage('이 조각은 여기에 맞지 않아요.');
      return;
    }
    const next = slots.map((existing, i) => i === index ? id : existing);
    setSlots(next);
    setMessage('');
  });
  return (
    <div className={styles.letterArea} data-short={simplified || undefined}>
      {!solved && <div className={styles.scraps}>
        {pieces.map(({ id, rotation }, index) => slots.includes(id) ? null : (
          <div key={id} className={styles.scrapTools}>
            <button type="button" className={styles.grab} aria-label={`편지 조각 ${index + 1} 선택, ${lines[id]}`} {...placement.bind(id)}>
              <span className={styles.paper} style={{ rotate: `${rotation * 90}deg` }}>{lines[id]}</span>
            </button>
            {!simplified && <button type="button" className={styles.rotateButton} aria-label={`편지 조각 ${index + 1} 회전, 현재 ${rotation * 90}도`}
              onClick={() => setPieces((all) => all.map((piece) => piece.id === id ? { ...piece, rotation: (piece.rotation + 1) % 4 } : piece))}>
              <RotateCw size={16} />
            </button>}
          </div>
        ))}
      </div>}
      <div className={styles.letterSlots}>
        {showBack ? <div className={styles.letterBack}><strong className={styles.letterCode}>{challenge.answer}</strong></div> : slots.map((id, i) => (
          <button key={i} type="button" className={styles.letterSlot} disabled={id !== null}
            aria-label={id === null ? `편지 ${i + 1}번째 빈칸` : undefined} {...placement.target(i)}>
            {id === null ? (simplified ? `${i + 1}번째 칸` : '조각 놓기') : lines[id]}
          </button>
        ))}
      </div>
      {solved && <button type="button" className={styles.flipLetter} aria-pressed={showBack}
        onClick={() => {
          setShowBack(!showBack);
          if (!showBack) onReady();
        }}><RotateCw size={16} /> {showBack ? '편지 앞면' : '편지 뒤집기'}</button>}
      {message && <p className={styles.feedback} role="status">{message}</p>}
      {placement.dragging && <div className={styles.dragPreview}
        style={{ left: placement.dragging.x, top: placement.dragging.y }}><span className={styles.paper}>{lines[placement.dragging.id]}</span></div>}
    </div>
  );
}

function KeyShape({ profile }) {
  const teeth = [...profile].flatMap((value, i) => {
    const x = 95 - i * 13;
    const y = [65, 75, 87, 98][Number(value)];
    return [`${x}% ${y}%`, `${x - 11}% ${y}%`, `${x - 11}% 58%`, `${x - 13}% 58%`];
  });
  return <span aria-hidden="true" className={styles.keyShape}
    style={{ clipPath: `polygon(0 35%, 8% 15%, 28% 15%, 37% 39%, 100% 39%, 100% 58%, ${teeth.join(', ')}, 37% 58%, 28% 84%, 8% 84%, 0 65%)` }} />;
}

function Keys({ challenge, onAnswer, feedback }) {
  const placement = usePlacement((id) => onAnswer(challenge.profiles[id]));
  return (
    <div className={styles.keyArea}>
      <button type="button" className={styles.lock}
        aria-label="자물쇠에 열쇠 삽입" {...placement.target(0)}>
        <span className={styles.socket}><KeyShape profile={challenge.answer} /></span>
        <span>열쇠 삽입</span>
      </button>
      <div className={styles.keyTray}>
        {challenge.profiles.map((profile, id) => (
          <button key={profile} type="button" className={styles.grab} {...placement.bind(id)}>
            <KeyShape profile={profile} />
            <span className={styles.itemCaption}>열쇠 {id + 1}</span>
          </button>
        ))}
      </div>
      {feedback && <p className={styles.feedback} role="status">{feedback}</p>}
      {placement.dragging && <div className={styles.dragPreview}
        style={{ left: placement.dragging.x, top: placement.dragging.y }}><KeyShape profile={challenge.profiles[placement.dragging.id]} /></div>}
    </div>
  );
}

export default function CaptchaModal({ onSuccess, onFail, onClose, simplified = false }) {
  const [challenge] = useState(() => createChallenge(simplified));
  const study = useCaptchaStudy(simplified, challenge.type);
  const [input, setInput] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [letterReady, setLetterReady] = useState(false);
  const [wallLit, setWallLit] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const titleRef = useRef(null);
  const terminal = useRef(false);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  async function check(answer) {
    if (terminal.current) return;
    if (answer === challenge.answer) {
      terminal.current = true;
      setVerifying(true);
      const features = study.finish('passed', attempts + 1);
      let verification;
      try {
        if (!features) throw new Error('Missing CAPTCHA interaction summary');
        const response = await fetch('/api/captcha-score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(features),
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) throw new Error('CAPTCHA score unavailable');
        ({ verification } = await response.json());
      } catch {
        onFail('unavailable');
        return;
      }
      if (verification === 'passed') onSuccess();
      else onFail(verification === 'bot' ? 'bot' : 'unavailable');
    } else if (attempts === 2) {
      terminal.current = true;
      study.finish('failed', attempts + 1);
      onFail('incorrect');
    } else {
      setAttempts(attempts + 1);
    }
  }

  const feedback = attempts > 0 ? `${challenge.type === 'keys' ? '이 열쇠는 맞지 않아요.' : '숫자를 다시 확인해 주세요.'} 남은 기회 ${3 - attempts}회` : '';
  const canEnterCode = (challenge.type !== 'letter' || letterReady) &&
    (!simplified || challenge.type !== 'flashlight' || wallLit);
  const codeLength = challenge.answer.length;
  const answerLabel = simplified && challenge.type === 'bottles' ? '병 번호' :
    codeLength === 2 ? '두 자리 암호' : '네 자리 암호';

  return (
    <section className={styles.panel} data-simple={simplified || undefined} aria-labelledby="escape-title">
      <button type="button" className={styles.close} aria-label="로그인으로 돌아가기" disabled={verifying} onClick={onClose}><X size={22} /></button>
      <h1 id="escape-title" ref={titleRef} tabIndex={-1}>{challenge.title}</h1>
      {study.enabled && <label className={styles.studyConsent}>
        <input type="checkbox" checked={study.consented} onChange={(event) => study.setConsent(event.target.checked)} />
        <span>CAPTCHA 사용성 연구에 참여합니다 (선택). 동의 후 퍼즐에서의 마우스 움직임, 클릭·터치 횟수, 소요 시간과 풀이 결과를 요약해 저장합니다.</span>
      </label>}
      <aside className={styles.parchment} aria-label="단서">
        <p className={styles.clue}>{challenge.clue}</p>
      </aside>
      <div className={styles.puzzle} {...study.events}>
        <p className={styles.verificationNote}>퍼즐 조작 요약을 자동화 여부 확인에 사용합니다.</p>
        {verifying && <p role="status">인증을 확인하고 있습니다…</p>}
        {challenge.type === 'bottles' && <Bottles bottles={challenge.bottles} simplified={simplified} />}
        {challenge.type === 'flashlight' && (simplified
          ? <WallLight answer={challenge.answer} lit={wallLit} onToggle={() => setWallLit((current) => !current)} />
          : <Flashlight answer={challenge.answer} heights={challenge.heights} />)}
        {challenge.type === 'letter' && <Letter challenge={challenge} simplified={simplified} onReady={() => setLetterReady(true)} />}
        {challenge.type === 'keys' && (simplified
          ? <MarkedKeys challenge={challenge} onAnswer={check} feedback={feedback} />
          : <Keys challenge={challenge} onAnswer={check} feedback={feedback} />)}
        {challenge.type !== 'keys' && (
          <form className={styles.answer} onSubmit={(event) => {
            event.preventDefault();
            if (canEnterCode && input.length === codeLength) check(input);
          }}>
            <label htmlFor="captcha-answer">{answerLabel}</label>
            <div>
              <input id="captcha-answer" type="text" inputMode="numeric" autoComplete="off" maxLength={codeLength} required
                pattern={`[0-9]{${codeLength}}`} value={input} disabled={!canEnterCode || verifying}
                onChange={(event) => setInput(event.target.value.replace(/[^0-9]/g, '').slice(0, codeLength))} />
              <button id="captcha-submit" type="submit" disabled={!canEnterCode || verifying || input.length !== codeLength}>확인</button>
            </div>
            {feedback && <p className={styles.feedback} role="status">{feedback}</p>}
          </form>
        )}
      </div>
    </section>
  );
}
