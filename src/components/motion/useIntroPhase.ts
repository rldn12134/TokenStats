'use client';

import { useEffect, useState } from 'react';
import { INTRO_MS } from '@/lib/motion';

/** 마운트 후 `INTRO_MS` 동안만 true. 서버 렌더와 첫 클라이언트 렌더는 true. */
export function useIntroPhase(): boolean {
  const [intro, setIntro] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIntro(false), INTRO_MS);
    return () => clearTimeout(timer);
  }, []);

  return intro;
}
