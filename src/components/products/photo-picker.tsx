import { useRef, useState } from 'react';
import { t } from '../../lib/i18n';
import { productPhoto } from '../../lib/product-photo';

/** A square to tap: takes a picture on a phone, opens a file on a computer. */
export function PhotoPicker({ photo, onChange }: { photo: string | null; onChange: (photo: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    try {
      onChange(await productPhoto(file));
    } catch (reason) {
      setError((reason as Error).message);
    }
  };

  return (
    <div className="flex w-[120px] flex-col gap-1">
      <button
        type="button"
        aria-label={photo ? t('Change the photo') : t('Add a photo')}
        onClick={() => input.current?.click()}
        className="flex size-[120px] items-center justify-center border bg-bg-panel text-sm text-text-tertiary hover:border-border-strong"
      >
        {photo ? <img src={photo} alt="" className="size-full object-cover" /> : t('Photo')}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label={t('Photo')}
        className="hidden"
        onChange={(e) => {
          choose(e.target.files?.[0]);
          // So that the same file can be chosen again.
          e.target.value = '';
        }}
      />
      {photo && (
        <button type="button" onClick={() => onChange(null)} className="link min-h-11 text-sm">
          {t('Remove the photo')}
        </button>
      )}
      {error && (
        <p role="alert" className="type-small text-error">
          {t(error)}
        </p>
      )}
    </div>
  );
}
