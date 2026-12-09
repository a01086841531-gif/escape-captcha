'use client';

import { useState, useCallback } from 'react';
import { KeyRound, Mail, Lock, Shield } from 'lucide-react';
import styles from './page.module.css';
import EscapeRoom from '@/components/EscapeRoom';
import ResultModal from '@/components/ResultModal';
import useLoginStudy from './useLoginStudy';

const forceAccessibleCaptcha = process.env.NODE_ENV === 'development' &&
  process.env.NEXT_PUBLIC_CAPTCHA_PRACTICE === 'accessible';

export default function Home() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [escapeRoom, setEscapeRoom] = useState(null);
  const [checking, setChecking] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState('');
  const [result, setResult] = useState(null);
  const { enabled, consented, setConsent, submit, formEvents } = useLoginStudy();

  /* ─── 모드 전환 ─── */
  const handleToggleMode = useCallback(() => {
    setConsent(false);
    setIsSignUp((prev) => !prev);
    setPasswordConfirm('');
    setResult(null);
    setVerificationMessage('');
  }, [setConsent]);

  /* ─── 로그인/회원가입 폼 제출 → 방탈출 뷰 전환 ─── */
  const handleLoginSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (checking) return;
      if (!email.trim() || !password.trim()) {
        alert('이메일과 비밀번호를 모두 입력해주세요.');
        return;
      }
      if (isSignUp) {
        if (!passwordConfirm.trim()) {
          alert('비밀번호 확인을 입력해주세요.');
          return;
        }
        if (password !== passwordConfirm) {
          alert('비밀번호가 일치하지 않습니다.');
          return;
        }
      }
      if (isSignUp) {
        setEscapeRoom('escape-room');
        return;
      }

      if (forceAccessibleCaptcha) {
        setEscapeRoom('accessible-escape-room');
        return;
      }

      setVerificationMessage('');
      setChecking(true);
      try {
        const challenge = await submit();
        if (challenge === 'escape-room' || challenge === 'accessible-escape-room') {
          setEscapeRoom(challenge);
        } else {
          setVerificationMessage('추가 확인이 필요합니다. 이 데모에서는 추가 인증이 아직 제공되지 않습니다.');
        }
      } catch {
        setVerificationMessage('로그인 방식을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      } finally {
        setChecking(false);
      }
    },
    [checking, email, password, isSignUp, passwordConfirm, submit]
  );

  /* ─── 캡챠 성공 → 로그인/회원가입 처리 ─── */
  const handleCaptchaSuccess = useCallback(() => {
    if (isSignUp) {
      setResult({ type: 'success', message: '회원가입이 완료되었습니다!' });
    } else {
      setResult({ type: 'success', message: '방탈출에 성공하셨습니다! 로그인이 완료되었습니다.' });
    }
  }, [isSignUp]);

  /* ─── 캡챠 실패 ─── */
  const handleCaptchaFail = useCallback((reason) => {
    if (reason === 'bot') {
      setResult({ type: 'bot', message: '퍼즐을 푸는 과정에서 자동화로 의심되는 활동이 감지됐어요.' });
    } else if (reason === 'unavailable') {
      setResult({ type: 'fail', message: '인증을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.' });
    } else {
      setResult({ type: 'fail', message: '캡챠 인증에 실패했습니다. 다시 시도해주세요.' });
    }
  }, []);

  /* ─── 결과 모달 닫기 → 로그인 화면으로 복귀 ─── */
  const handleResultClose = useCallback(() => {
    setResult(null);
    setEscapeRoom(null);
  }, []);

  /* ─── 방탈출 뷰 ─── */
  if (escapeRoom) {
    return (
      <div className={styles.escapeOverlay}>
        <EscapeRoom
          simplified={escapeRoom === 'accessible-escape-room'}
          onCaptchaSuccess={handleCaptchaSuccess}
          onCaptchaFail={handleCaptchaFail}
          onClose={handleResultClose}
        />
        {result && (
          <ResultModal
            type={result.type}
            message={result.message}
            onClose={handleResultClose}
          />
        )}
      </div>
    );
  }

  /* ─── 로그인 뷰 ─── */
  return (
    <div className={styles.page}>
      {/* Floating particles */}
      <div className={styles.particles}>
        {Array.from({ length: 20 }).map((_, i) => (
          <div
            key={i}
            className={styles.particle}
            style={{
              left: `${(i * 17 + 3) % 100}%`,
              animationDelay: `${(i * 1.3) % 8}s`,
              animationDuration: `${6 + (i * 0.7) % 6}s`,
            }}
          />
        ))}
      </div>

      <div className={styles.loginContainer}>
        <div className={styles.loginCard}>
          {/* Icon */}
          <div className={styles.iconWrapper}>
            <div className={styles.iconCircle}>
              <KeyRound />
            </div>
          </div>

          {/* Title */}
          <h1 className={styles.title}>{isSignUp ? 'ESCAPE REGISTER' : 'ESCAPE LOGIN'}</h1>
          <p className={styles.subtitle}>
            {isSignUp ? (
              <>
                방탈출에 성공해야 회원가입할 수 있습니다.<br />
                당신의 지혜를 시험합니다.
              </>
            ) : (
              <>
                로그인하려면 확인 절차를 진행해 주세요.
              </>
            )}
          </p>

          {/* Form */}
          {!isSignUp && !forceAccessibleCaptcha && (
            <label className={styles.studyConsent}>
              <input
                type="checkbox"
                checked={consented}
                disabled={checking}
                onChange={(event) => setConsent(event.target.checked)}
              />
              <span>{enabled
                ? '로그인 사용성 연구에 참여합니다. 동의 후 클릭, 입력칸 이동, 오류 횟수와 소요 시간을 저장하고 로그인 확인 방식 선택에 사용합니다.'
                : '동의 후 클릭, 입력칸 이동, 오류 횟수와 소요 시간을 로그인 확인 방식 선택에 사용합니다.'}</span>
            </label>
          )}
          <form className={styles.form} onSubmit={handleLoginSubmit} {...formEvents}>
            <div className={styles.inputGroup}>
              <label className={styles.label} htmlFor="login-email">
                이메일
              </label>
              <div className={styles.inputWrapper}>
                <input
                  id="login-email"
                  className={styles.input}
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
                <Mail className={styles.inputIcon} />
              </div>
            </div>

            <div className={styles.inputGroup}>
              <label className={styles.label} htmlFor="login-password">
                비밀번호
              </label>
              <div className={styles.inputWrapper}>
                <input
                  id="login-password"
                  className={styles.input}
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  required
                />
                <Lock className={styles.inputIcon} />
              </div>
            </div>

            {isSignUp && (
              <div className={styles.inputGroup}>
                <label className={styles.label} htmlFor="login-password-confirm">
                  비밀번호 확인
                </label>
                <div className={styles.inputWrapper}>
                  <input
                    id="login-password-confirm"
                    className={styles.input}
                    type="password"
                    placeholder="••••••••"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                  <Lock className={styles.inputIcon} />
                </div>
              </div>
            )}

            <button id="login-submit" type="submit" className={styles.submitBtn} disabled={checking}>
              {isSignUp ? '회원가입' : checking ? '확인 중…' : '로그인'}
            </button>
            {verificationMessage && <p role="status">{verificationMessage}</p>}
          </form>

          {/* Toggle Mode */}
          <div className={styles.toggleMode}>
            {isSignUp ? (
              <>
                이미 계정이 있으신가요?
                <button type="button" className={styles.toggleLink} onClick={handleToggleMode} disabled={checking}>
                  로그인하기
                </button>
              </>
            ) : (
              <>
                아직 계정이 없으신가요?
                <button type="button" className={styles.toggleLink} onClick={handleToggleMode} disabled={checking}>
                  회원가입하기
                </button>
              </>
            )}
          </div>

          {/* Footer */}
          <div className={styles.footer}>
            <Shield size={14} />
            캡챠 인증이 필요합니다
          </div>
        </div>
      </div>

      {/* Result Modal */}
      {result && (
        <ResultModal
          type={result.type}
          message={result.message}
          onClose={handleResultClose}
        />
      )}
    </div>
  );
}
