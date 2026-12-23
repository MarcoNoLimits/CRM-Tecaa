import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { t } from '../../lib/i18n';
import { Button, Input } from '../ui';

/** Full-screen camera that reads one barcode, with typing as the way out when it can't. */
export function Scanner({ message, onCode, onClose }: { message?: string; onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const report = useRef(onCode);
  report.current = onCode;
  const [failed, setFailed] = useState(false);
  const [typed, setTyped] = useState('');

  useEffect(() => {
    let stop: (() => void) | undefined;
    let closed = false;
    (async () => {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      if (closed || !video.current) return;
      const controls = await new BrowserMultiFormatReader().decodeFromConstraints(
        { video: { facingMode: 'environment', width: { ideal: 1280 } } },
        video.current,
        (result, _error, current) => {
          if (!result || closed) return;
          closed = true;
          current.stop();
          navigator.vibrate?.(60);
          report.current(result.getText());
        },
      );
      if (closed) controls.stop();
      else stop = () => controls.stop();
    })().catch(() => setFailed(true));
    return () => {
      closed = true;
      stop?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-bg-primary" role="dialog" aria-label={t('Scan a barcode')}>
      <div className="flex items-center justify-between gap-3 px-4 h-14 shrink-0">
        <p className="text-base font-[590] text-text-primary">{message ?? t('Scan a barcode')}</p>
        <button type="button" aria-label={t('Close')} onClick={onClose} className="p-2 text-text-secondary hover:text-text-primary">
          <X size={20} />
        </button>
      </div>
      <div className="relative flex-1 min-h-0 bg-black">
        {failed ? (
          <p className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm text-text-secondary">
            {t("The camera isn't available. Allow it in your browser, or type the code below.")}
          </p>
        ) : (
          <>
            {/* biome-ignore lint/a11y/useMediaCaption: live camera picture, there is no sound */}
            <video ref={video} className="w-full h-full object-cover" playsInline muted />
            <div className="absolute inset-x-10 top-1/2 h-28 -translate-y-1/2 border-2 border-text-primary rounded-radius-lg pointer-events-none" />
          </>
        )}
      </div>
      <form
        className="flex gap-2 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim()) onCode(typed.trim());
        }}
      >
        <Input
          aria-label={t('Barcode')}
          placeholder={t('Or type the code')}
          inputMode="numeric"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          className="flex-1"
        />
        <Button type="submit" size="sm" disabled={!typed.trim()}>
          {t('Use this code')}
        </Button>
      </form>
    </div>
  );
}
