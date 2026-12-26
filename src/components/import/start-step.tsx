import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { type Cell, type Table, ImportError, IMPORT_ERRORS, parseText, readFile, readList, type ProductList } from '../../lib/import';
import { amount } from '../../lib/format';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { Button, Message, TableBox, Textarea } from '../ui';
import { exampleList, makeWorkbook } from './example';

const card = 'flex flex-col gap-4 px-6 py-8';

function downloadTemplate() {
  const rows: Cell[][] = [
    [t('Name'), t('Reference'), t('Barcode'), t('Type'), t('Buying price'), t('Selling price'), t('Quantity')],
    ['Souris USB', 'SOU-001', '6130012011035', t('Accessories'), 1400, 2500, 60],
    ['SSD 512 Go SATA', '', '6130012011066', t('Components and storage'), 30000, 37500, 8],
  ];
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const url = URL.createObjectURL(new Blob([makeWorkbook(t('Products'), rows) as BlobPart], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${t('product-list')}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface StartStepProps {
  /** `name` says where the list comes from. */
  onList: (list: ProductList, name: string) => void;
  onEmptyTable: () => void;
}

/** Step 1: a file, pasted lines or an empty table. */
export function StartStep({ onList, onEmptyTable }: StartStepProps) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const [reading, setReading] = useState(false);

  const load = async (name: string, read: () => Table | Promise<Table>) => {
    setError('');
    setReading(true);
    try {
      onList(readList(await read()), name);
    } catch (reason) {
      setError(t(reason instanceof ImportError ? reason.message : IMPORT_ERRORS.unreadable));
      setReading(false);
    }
  };
  const loadFile = (file: File | undefined) => file && load(file.name, () => readFile(file));

  return (
    // Dropping works anywhere on this step, so a near miss doesn't make the browser open the file.
    <div
      className="flex flex-col gap-6 sm:gap-8"
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        loadFile(e.dataTransfer.files[0]);
      }}
    >
      {error && <Message tone="error">{error}</Message>}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-6">
        <section className={cn(card, 'border-2 border-dashed', over ? 'border-accent bg-accent-soft' : 'border-border-strong bg-bg-panel')}>
          <Upload size={32} strokeWidth={1.5} className="text-accent" aria-hidden />
          <div>
            <h2 className="type-title">{t('A file')}</h2>
            <p className="mt-1">{t('Excel or CSV. Drop it here, or choose it.')}</p>
          </div>
          <Button className="mt-auto" isLoading={reading} onClick={() => input.current?.click()}>
            {t('Choose a file')}
          </Button>
          <input
            ref={input}
            type="file"
            hidden
            aria-label={t('Choose a file')}
            accept=".xlsx,.xls,.csv,.txt,.tsv"
            onChange={(e) => {
              loadFile(e.target.files?.[0]);
              // The same file can be chosen again once it is corrected.
              e.target.value = '';
            }}
          />
        </section>
        <section className={cn(card, 'border')}>
          <div>
            <h2 className="type-title">{t('Copy and paste')}</h2>
            <p className="mt-1">{t('Copy the lines in Excel or Google Sheets, paste them here.')}</p>
          </div>
          <Textarea aria-label={t('Copied lines')} placeholder={t('Paste here')} value={text} onChange={(e) => setText(e.target.value)} className="h-24 resize-y whitespace-pre font-mono text-[13px] leading-5" />
          <Button
            variant="secondary"
            className="mt-auto"
            disabled={reading}
            onClick={() => (text.trim() ? load(t('Pasted lines'), () => parseText(text)) : setError(t('Paste your lines in the box first.')))}
          >
            {t('Read the lines')}
          </Button>
        </section>
        <section className={cn(card, 'border')}>
          <div>
            <h2 className="type-title">{t('Fill in a table')}</h2>
            <p className="mt-1">{t('No list? Type or scan your products, one line each.')}</p>
          </div>
          <Button variant="secondary" className="mt-auto" onClick={onEmptyTable}>
            {t('Open the table')}
          </Button>
        </section>
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 lg:flex-1">
            <h2 className="type-title">{t('What a good list looks like')}</h2>
            <p className="type-small text-text-tertiary">{t('Only the name and the selling price are needed. The order of the columns does not matter.')}</p>
          </div>
          <div className="flex flex-wrap gap-3 lg:shrink-0">
            <Button variant="secondary" disabled={reading} onClick={() => load(t('Example'), exampleList)}>
              {t('Try with an example')}
            </Button>
            <Button variant="ghost" className="max-lg:px-0 sm:order-first" onClick={downloadTemplate}>
              <Download size={20} strokeWidth={1.5} aria-hidden />
              {t('Download a model')}
            </Button>
          </div>
        </div>
        <TableBox label={t('What a good list looks like')} minWidth={800}>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{t('Name')}</th>
                <th scope="col">{t('Reference')}</th>
                <th scope="col">{t('Barcode')}</th>
                <th scope="col">{t('Type')}</th>
                <th scope="col" className="num">{t('Buying price')}</th>
                <th scope="col" className="num">{t('Selling price')}</th>
                <th scope="col" className="num">{t('Quantity')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Souris USB</th>
                <td className="type-mono">SOU-001</td>
                <td className="type-mono">6130012011035</td>
                <td>{t('Accessories')}</td>
                <td className="num type-mono">{amount(1400)}</td>
                <td className="num type-mono">{amount(2500)}</td>
                <td className="num type-mono">60</td>
              </tr>
              <tr>
                <th scope="row">SSD 512 Go SATA</th>
                <td className="text-text-tertiary">{t('Created for you')}</td>
                <td className="type-mono">6130012011066</td>
                <td>{t('Components and storage')}</td>
                <td className="num type-mono">{amount(30000)}</td>
                <td className="num type-mono">{amount(37500)}</td>
                <td className="num type-mono">8</td>
              </tr>
            </tbody>
          </table>
        </TableBox>
      </section>
    </div>
  );
}
