import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'TokenStats',
  description: 'token-monitor 기반 프로젝트별 AI 토큰 사용량'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen antialiased">
        <header className="border-b border-border/80 bg-background/70 backdrop-blur">
          <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <span className="inline-block h-3 w-3 rounded-sm bg-primary shadow-[0_0_18px_rgba(67,224,111,0.75)]" />
              TokenStats
            </Link>
            <Link href="/admin" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              관리자
            </Link>
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
