import { useId, useState } from 'react';
import { cn } from '../../lib/utils';
import { Input } from '../ui';

export interface Option {
  key: string;
  content: React.ReactNode;
  onSelect: () => void;
}

interface ComboboxProps {
  id?: string;
  /** Only when there is no visible label. */
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  placeholder: string;
  query: string;
  onQuery: (query: string) => void;
  options: Option[];
  /** Said when there is nothing to choose. */
  empty: string;
  inputRef?: React.Ref<HTMLInputElement>;
}

/** A search field with a list below: arrows to move, Enter to choose, Escape to close. */
export function Combobox({ query, onQuery, options, empty, inputRef, ...input }: ComboboxProps) {
  const list = useId();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const active = Math.min(at, options.length - 1);

  const show = (next: boolean) => {
    setOpen(next);
    setAt(0);
  };
  const choose = (option: Option) => {
    show(false);
    option.onSelect();
  };
  const move = (step: number) => {
    if (!open) return show(true);
    if (options.length > 0) setAt((active + step + options.length) % options.length);
  };

  return (
    <div className="relative">
      <Input
        ref={inputRef}
        role="combobox"
        aria-expanded={open}
        aria-controls={list}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${list}-${active}` : undefined}
        autoComplete="off"
        value={query}
        onChange={(e) => {
          onQuery(e.target.value);
          show(true);
        }}
        onClick={() => setOpen(true)}
        onBlur={() => show(false)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'ArrowDown') move(1);
          else if (e.key === 'ArrowUp') move(-1);
          else if (e.key === 'Enter' && open && options[active]) choose(options[active]);
          else if (e.key === 'Escape' && open) show(false);
          else return;
          e.preventDefault();
        }}
        {...input}
      />
      {open && options.length === 0 && (
        <p id={list} role="status" className="absolute inset-x-0 top-full z-30 -mt-px border border-border-strong bg-bg-surface px-3 py-2.5 text-text-tertiary">
          {empty}
        </p>
      )}
      {open && options.length > 0 && (
        // Keeping the focus in the field: a press on the list must not close it first.
        <div
          id={list}
          role="listbox"
          aria-label={input.placeholder}
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute inset-x-0 top-full z-30 -mt-px max-h-80 overflow-y-auto border border-border-strong bg-bg-surface"
        >
          {options.map((option, i) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: the field handles the keys
            <div
              key={option.key}
              id={`${list}-${i}`}
              ref={
                i === active
                  ? (row) => {
                      row?.scrollIntoView({ block: 'nearest' });
                    }
                  : undefined
              }
              role="option"
              tabIndex={-1}
              aria-selected={i === active}
              onClick={() => choose(option)}
              onMouseMove={() => i !== active && setAt(i)}
              className={cn('flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2', i === active && 'bg-accent-soft outline outline-2 -outline-offset-2 outline-accent')}
            >
              {option.content}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
