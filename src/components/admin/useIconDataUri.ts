import { useEffect, useState } from 'react';

async function fetchDataUri(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`대표 이미지를 받지 못했습니다 (${response.status})`);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * 이미지 주소를 data: 주소로 바꾼다. `<img>`로 읽는 SVG 미리보기는 외부 이미지를 불러오지 못한다.
 * 받는 동안과 실패했을 때는 null이다.
 */
export function useIconDataUri(url: string | null): string | null {
  const [loaded, setLoaded] = useState<{ url: string; dataUri: string } | null>(null);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    fetchDataUri(url)
      .then((dataUri) => !cancelled && setLoaded({ url, dataUri }))
      .catch(() => {}); // 미리보기는 첫 글자 타일로 남는다.
    return () => {
      cancelled = true;
    };
  }, [url]);

  return loaded && loaded.url === url ? loaded.dataUri : null;
}
