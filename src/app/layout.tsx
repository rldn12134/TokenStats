import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { SiteHeader } from '@/components/SiteHeader';
import './globals.css';

// 빌드 중 네트워크 요청이 없도록 npm 패키지의 글꼴 파일을 직접 불러온다.
const figtree = localFont({
  src: '../../node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2',
  variable: '--font-figtree',
  weight: '300 900',
  display: 'swap'
});

const pretendard = localFont({
  src: '../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2',
  variable: '--font-pretendard',
  weight: '45 920',
  display: 'swap',
  // 약 2MB라 미리 불러오면 첫 화면에 필요한 CSS·JS와 대역폭을 다툰다.
  preload: false
});

export const metadata: Metadata = {
  title: 'TokenStats',
  description: 'token-monitor 기반 프로젝트별 AI 토큰 사용량'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${figtree.variable} ${pretendard.variable}`}>
      <body className="min-h-screen antialiased">
        <SiteHeader />
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
