'use client';

import { useState } from 'react';
import Image from 'next/image';
import styles from './EscapeRoom.module.css';
import CaptchaModal from './CaptchaModal';

export default function EscapeRoom({ simplified, onCaptchaSuccess, onCaptchaFail, onClose }) {
  const [finished, setFinished] = useState(false);

  function finish(callback) {
    setFinished(true);
    callback();
  }

  return (
    <main className={styles.escapeRoom}>
      <Image src="/escape_room_bg.png" alt="" fill className={styles.roomImage} sizes="100vw" />
      {!finished && (
        <CaptchaModal
          simplified={simplified}
          onSuccess={() => finish(onCaptchaSuccess)}
          onFail={(reason) => finish(() => onCaptchaFail(reason))}
          onClose={onClose}
        />
      )}
    </main>
  );
}
