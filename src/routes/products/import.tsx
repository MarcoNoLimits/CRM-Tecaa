import { useState } from 'react';
import { CheckStep, type Draft } from '../../components/import/check-step';
import { DoneStep, type ImportResult } from '../../components/import/done-step';
import { StartStep } from '../../components/import/start-step';
import { Button, Message, Page, PageHeader, Skeleton } from '../../components/ui';
import { type ImportRow, useImportProducts, useOrg, useProducts, useUndoImport } from '../../hooks/use-shop';
import { emptyLine, toLines } from '../../lib/import';
import { errorText, resendText } from '../../lib/error-text';
import { t } from '../../lib/i18n';

/** Several products at once, in two steps: a list, then a check. Nothing is saved before the last button. */
export default function ImportProductsPage() {
  const products = useProducts();
  const currency = useOrg().data?.currency ?? 'XOF';
  const save = useImportProducts();
  const undo = useUndoImport();
  const [id, setId] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState<Draft | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const restart = () => {
    save.reset();
    undo.reset();
    setResult(null);
    setDraft(null);
  };
  const saveRows = (rows: ImportRow[], skipped: number) => {
    undo.reset();
    save.mutate(
      { p_id: id, p_rows: rows, p_update_prices: true },
      {
        onSuccess: (saved) => {
          setResult({ ...saved, skipped });
          setId(crypto.randomUUID());
        },
      },
    );
  };
  const message = (error: Error | null) => error && errorText(error);

  const subtitle = result
    ? undefined
    : draft
      ? [
          draft.list && t('{name}, {count} line.|{name}, {count} lines.', { name: draft.name, count: draft.lines.length }),
          t('Nothing is saved before you agree.'),
        ]
          .filter(Boolean)
          .join(' ')
      : t('From a file, a copy and paste or an empty table');

  return (
    <Page>
      <PageHeader back={{ to: '/products', label: t('Products') }} title={t('Add several products')} subtitle={subtitle} />
      {result ? (
        <DoneStep
          result={result}
          undoing={undo.isPending}
          error={message(undo.error as Error | null)}
          onUndo={() => undo.mutate(result.id, { onSuccess: () => setResult(null) })}
          onRestart={restart}
        />
      ) : !draft ? (
        <StartStep
          onList={(list, name) => setDraft({ name, list, columns: list.columns, lines: toLines(list, currency) })}
          onEmptyTable={() => setDraft({ name: '', list: null, columns: null, lines: [0, 1, 2, 3, 4].map(emptyLine) })}
        />
      ) : products.data ? (
        <>
          {undo.isSuccess && <Message tone="success">{t('The import was undone. Your products are as they were before.')}</Message>}
          <CheckStep
            draft={draft}
            onDraft={setDraft}
            products={products.data}
            currency={currency}
            saving={save.isPending}
            error={save.error && resendText(save.error)}
            onSave={saveRows}
            onRestart={restart}
          />
        </>
      ) : products.isError ? (
        <Message tone="error" className="flex flex-wrap items-center justify-between gap-3">
          {t("Couldn't load the products. Check your connection.")}
          <Button variant="secondary" onClick={() => products.refetch()}>
            {t('Try again')}
          </Button>
        </Message>
      ) : (
        <Skeleton className="h-96" />
      )}
    </Page>
  );
}
