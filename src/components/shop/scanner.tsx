import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { newReadings } from '../../lib/barcode';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { DialogOverlay } from '../ui/dialog';
import { Input } from '../ui/input';
import { useReturnFocus } from '../ui/return-focus';

interface ScannerProps {
  message?: React.ReactNode;
  onCode: (code: string) => void;
  onClose: () => void;
  /** Keeps reading after a code, for several products in a row. Without it, the camera stops at the first one. */
  continuous?: boolean;
  /** Shown under the camera, which then fills the screen: the phone layout of the till. */
  children?: React.ReactNode;
}

/** Reads barcodes with the camera. The code can be typed when the camera can't read it. */
export function Scanner({ message, onCode, onClose, continuous = false, children }: ScannerProps) {
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const { remember, onCloseAutoFocus } = useReturnFocus();
  const full = children !== undefined;

  return (
    <RadixDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <RadixDialog.Portal>
        <DialogOverlay className="z-[60]" />
        <RadixDialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={onCloseAutoFocus}
          onOpenAutoFocus={(e) => {
            // Not on phones, where the keyboard would cover the camera.
            if (!window.matchMedia('(pointer: fine)').matches || !input.current) return;
            e.preventDefault();
            input.current.focus();
          }}
          className={cn(
            'fixed z-[60] flex flex-col bg-bg-surface',
            full ? 'inset-0' : 'inset-x-0 top-1/2 mx-auto max-h-dvh max-w-lg -translate-y-1/2 overflow-y-auto',
          )}
        >
          {remember}
          <RadixDialog.Title className="sr-only">{t('Scan a barcode')}</RadixDialog.Title>
          <div className="relative h-80 max-h-[45dvh] shrink-0 overflow-hidden bg-black text-on-accent">
            {failed ? (
              <p className="absolute inset-0 flex items-center justify-center px-8 text-center">
                {t("The camera isn't available. Allow it in your browser, or type the code below.")}
              </p>
            ) : (
              <>
                <Camera continuous={continuous} onCode={onCode} onFail={() => setFailed(true)} />
                <Corners />
                <p className="absolute inset-x-0 bottom-4 text-center">
                  <span className="inline-block bg-black px-3 py-2">{t('Point the camera at the barcode')}</span>
                </p>
              </>
            )}
            <RadixDialog.Close
              aria-label={t('Close')}
              className="absolute right-2 top-2 flex size-11 items-center justify-center bg-black focus-visible:outline-on-accent"
            >
              <X size={20} strokeWidth={1.5} aria-hidden />
            </RadixDialog.Close>
            {full && !failed && !typing && (
              <button
                type="button"
                onClick={() => setTyping(true)}
                className="absolute left-2 top-2 min-h-11 bg-black px-3 text-sm underline underline-offset-2 focus-visible:outline-on-accent"
              >
                {t('Type the code')}
              </button>
            )}
          </div>
          {message && (
            <div role="status" className="bg-bg-panel px-5 py-3">
              {message}
            </div>
          )}
          {(!full || failed || typing) && (
            <form
              className="flex shrink-0 gap-3 border-b p-5"
              onSubmit={(e) => {
                e.preventDefault();
                const code = typed.trim();
                if (!code) return;
                setTyped('');
                onCode(code);
              }}
            >
              <Input
                ref={input}
                autoFocus={typing}
                aria-label={t('Barcode')}
                placeholder={t('Or type the code')}
                inputMode="numeric"
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
              <Button type="submit" variant="secondary" disabled={!typed.trim()} className="shrink-0">
                {t('Use this code')}
              </Button>
            </form>
          )}
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

const Corners = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 290 164"
    fill="none"
    strokeWidth={3}
    className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto w-[290px] max-w-[80%] -translate-y-1/2 stroke-chart"
  >
    <path d="M2 34V2h32M256 2h32v32M288 130v32h-32M34 162H2v-32" />
  </svg>
);

function Camera({ continuous, onCode, onFail }: { continuous: boolean; onCode: (code: string) => void; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const latest = useRef({ onCode, onFail });
  latest.current = { onCode, onFail };

  useEffect(() => {
    let stop: (() => void) | undefined;
    let closed = false;
    const isNew = newReadings();
    (async () => {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      if (closed || !video.current) return;
      const controls = await new BrowserMultiFormatReader().decodeFromConstraints(
        { video: { facingMode: 'environment', width: { ideal: 1280 } } },
        video.current,
        (result, _error, current) => {
          if (!result || closed) return;
          const code = result.getText();
          if (!isNew(code)) return;
          if (!continuous) {
            closed = true;
            current.stop();
          }
          navigator.vibrate?.(60);
          latest.current.onCode(code);
        },
      );
      if (closed) controls.stop();
      else stop = () => controls.stop();
    })().catch(() => !closed && latest.current.onFail());
    return () => {
      closed = true;
      stop?.();
    };
  }, [continuous]);

  return <video ref={video} className="size-full object-cover" playsInline muted />;
}
