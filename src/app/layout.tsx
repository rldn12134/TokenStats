import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { SiteHeader } from '@/components/SiteHeader';
import { THEME_INIT_SCRIPT } from '@/shared/theme';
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
    // 시작 스크립트가 서버 마크업에 없는 data-theme·colorScheme을 붙이므로 html의 불일치 경고를 끈다.
    <html lang="ko" className={`${figtree.variable} ${pretendard.variable}`} suppressHydrationWarning>
      <head>
        {/* 첫 그림 전에 테마를 정해 다른 테마가 잠깐 보이는 깜빡임을 막는다. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <SiteHeader />
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
