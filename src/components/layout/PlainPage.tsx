import { useEffect } from 'react';

/** A page outside the app's frame: the login, and what stops someone from getting in. */
export function PlainPage({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  useEffect(() => {
    document.title = `${title} · CRM Tecaa`;
  }, [title]);
  return (
    <div className="flex min-h-dvh flex-col bg-bg-primary">
      <div aria-hidden className="h-1 shrink-0 bg-flow" />
      <main className="mx-auto flex w-full max-w-[448px] flex-1 flex-col justify-center gap-8 px-4 py-10 sm:px-6">
        <img src="/tecaa.svg" alt="TECAA CRM" className="h-auto w-[148px] self-start" />
        <div>
          <h1 className="type-title">{title}</h1>
          {text && <p className="mt-2 break-words text-text-tertiary">{text}</p>}
        </div>
        {children}
      </main>
    </div>
  );
}
