import { Suspense, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../components/layout/Sidebar';
import { Topbar } from '../components/layout/Topbar';
import { GlobalShell } from '../components/layout/GlobalShell';
import { Page, Skeleton } from '../components/ui';
import { DemoBanner } from '../components/layout/DemoBanner';
import { useAuth } from '../hooks/use-auth';
import { t } from '../lib/i18n';
import { keepFocus } from '../lib/keep-focus';

export default function Layout() {
  // Initialize auth store subscription on layout mount
  useAuth();
  useEffect(keepFocus, []);

  return (
    <div className="flex h-dvh flex-col bg-bg-primary print:block print:h-auto">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:bg-bg-surface focus:p-3">
        {t('Skip to content')}
      </a>
      <div aria-hidden className="h-1 shrink-0 bg-flow print:hidden" />
      <div className="flex min-h-0 flex-1 print:block">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <DemoBanner />
          <Topbar />
          {/* scroll-pb keeps what has the focus above the bars at the bottom of a phone. */}
          {/* relative: hidden texts for screen readers inside must scroll with it, not make the whole page longer. */}
          <main id="content" tabIndex={-1} className="relative flex-1 scroll-pb-36 overflow-auto pb-16 outline-none lg:scroll-pb-0 lg:pb-0">
            <Suspense fallback={<PageLoading />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
      {/* Global command palette + all drawers + keyboard shortcuts */}
      <GlobalShell />
    </div>
  );
}

function PageLoading() {
  return (
    <Page>
      <p role="status" className="sr-only">
        {t('Loading…')}
      </p>
      <Skeleton className="h-8 w-60" />
      <Skeleton className="h-40 w-full" />
    </Page>
  );
}
