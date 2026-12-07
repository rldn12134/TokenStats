import { AppLink } from '@/components/nav/AppLink';
import { NavigationProgress } from '@/components/nav/NavigationProgress';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

const linkClassName =
  'rounded-sm text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50';

export function SiteHeader() {
  // 페이지가 전환되는 동안 머리글과 진행 막대는 제자리에 고정한다.
  return (
    <header
      data-slot="site-header"
      className="sticky top-0 z-40 border-b border-border bg-header backdrop-blur"
      style={{ viewTransitionName: 'site-header' }}
    >
      {/* 본문(main)과 같은 폭·여백을 써서 로고와 링크가 아래 내용의 가장자리와 맞는다. */}
      <nav className="mx-auto flex h-14 max-w-6xl items-center gap-7 px-4">
        <AppLink
          href="/"
          className="flex items-center gap-[9px] rounded-sm text-lg font-extrabold tracking-tight outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span
            aria-hidden="true"
            className="inline-block size-3.5 rounded-[4px] bg-linear-135 from-primary-bright to-primary shadow-[0_0_18px_rgba(47,123,255,0.7)]"
          />
          TokenStats
        </AppLink>
        <AppLink href="/" className={linkClassName}>
          프로젝트
        </AppLink>
        <div className="ml-auto flex items-center gap-3">
          <AppLink href="/admin" className={linkClassName}>
            관리자
          </AppLink>
          <ThemeToggle />
        </div>
      </nav>
      <NavigationProgress />
    </header>
  );
}
