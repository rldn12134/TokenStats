import { AppLink } from '@/components/nav/AppLink';
import { NavigationProgress } from '@/components/nav/NavigationProgress';

const linkClassName =
  'rounded-sm text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50';

export function SiteHeader() {
  // 페이지가 전환되는 동안 머리글과 진행 막대는 제자리에 고정한다.
  return (
    <header
      data-slot="site-header"
      className="sticky top-0 z-40 border-b border-border bg-black/55 backdrop-blur"
      style={{ viewTransitionName: 'site-header' }}
    >
      <nav className="flex h-14 items-center gap-7 px-4 sm:px-8">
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
        <AppLink href="/admin" className={`ml-auto ${linkClassName}`}>
          관리자
        </AppLink>
      </nav>
      <NavigationProgress />
    </header>
  );
}
