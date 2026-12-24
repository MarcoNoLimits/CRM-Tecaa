/**
 * Keeps the keyboard in place when what had the focus goes away: a removed line, a form that closes,
 * a page that changes. Browsers then drop the focus, and the next Tab starts again from the top.
 */

const FIELD = 'input:not([type=checkbox], [type=radio], [type=file], [type=hidden]), select, textarea';
const FOCUSABLE = `${FIELD}, a[href], button, input[type=checkbox], input[type=radio], [tabindex]:not([tabindex="-1"])`;
/** Panels and menus give the focus back by themselves (see ui/return-focus). */
const LAYER = '[role=dialog], [role=menu], [role=listbox]';
/** Put on the title of what replaces a form, with tabIndex={-1}: it is read before the buttons under it. */
const FIRST = '[data-focus-first]';

/** Long enough for a screen that chooses its own focus, too short to be noticed. */
const SETTLE = 50;
/** A button that stays disabled this long will not come back by itself. */
const DISABLED = 600;

const isLost = () => !document.activeElement || document.activeElement === document.body;
const isTouch = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;
const content = () => document.getElementById('content');

/** Moves the focus only when nothing has it. */
export function focusIfLost(element: HTMLElement | null | undefined) {
  if (isLost()) element?.focus();
}

const usable = (element: Element): element is HTMLElement => !element.matches(':disabled') && (element.checkVisibility?.() ?? true);

/** The first field, else the first button or link. On a phone never a field: the keyboard would cover the screen. */
function firstIn(box: Element): HTMLElement | undefined {
  const all = [box, ...box.querySelectorAll(FOCUSABLE)].filter((element) => element.matches(FOCUSABLE)).filter(usable);
  const found = isTouch() ? all.find((element) => !element.matches(FIELD)) : (all.find((element) => element.matches(FIELD)) ?? all[0]);
  // In a row of choices, the one already chosen.
  const chosen = found?.closest('[role=group]')?.querySelector('[aria-pressed=true]');
  return chosen && usable(chosen) ? chosen : found;
}

interface Step {
  node: Element;
  parent: Element | null;
  index: number;
}

/** Where an element is, up to the page: still known once it is gone. */
function trailOf(element: Element): Step[] {
  const trail: Step[] = [];
  for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
    trail.push({ node, parent: node.parentElement, index: node.parentElement ? [...node.parentElement.children].indexOf(node) : 0 });
  }
  return trail;
}

/** What took the place of the element, else what is closest to it. */
function nearest(trail: Step[]): HTMLElement | null {
  const page = content();
  for (const { parent, index } of trail) {
    if (!parent?.isConnected) continue;
    if (parent === page || !page?.contains(parent)) break;
    const around = [...parent.children];
    const title = parent.querySelector<HTMLElement>(FIRST);
    if (title) return title;
    for (const box of byDistance(around, index)) {
      const found = firstIn(box);
      if (found) return found;
    }
  }
  return page;
}

const byDistance = (boxes: Element[], index: number) =>
  boxes.map((box, i) => ({ box, far: Math.abs(i - index) })).sort((a, b) => a.far - b.far).map(({ box }) => box);

/** Starts watching. Returns how to stop. */
export function keepFocus(): () => void {
  let trail: Step[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  const remember = () => {
    const active = document.activeElement;
    if (active && active !== document.body) trail = trailOf(active);
  };
  const recover = (waited: boolean) => {
    if (!isLost()) return remember();
    const last = trail[0]?.node;
    if (!last || last.closest(LAYER) || document.querySelector('[role=dialog]')) return;
    if (last.isConnected) {
      if (last.matches(':disabled')) {
        // Busy: its button works again in a moment.
        if (last.closest('[aria-busy=true]')) return;
        if (!waited) {
          timer = setTimeout(() => recover(true), DISABLED);
          return;
        }
      } else {
        // Moved to another place in a list. A field left on purpose (the keyboard of a phone was closed) stays left.
        if (!last.matches(FIELD)) (last as HTMLElement).focus();
        return;
      }
    }
    nearest(trail)?.focus();
  };

  const watcher = new MutationObserver(() => {
    if (!isLost()) return remember();
    clearTimeout(timer);
    timer = setTimeout(() => recover(false), SETTLE);
  });
  // A click beside everything lets go of the focus on purpose.
  const press = (event: Event) => {
    if (!trail[0]?.node.contains(event.target as Node)) trail = [];
  };

  watcher.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled', 'aria-busy'] });
  document.addEventListener('focusin', remember);
  document.addEventListener('pointerdown', press, true);
  return () => {
    clearTimeout(timer);
    watcher.disconnect();
    document.removeEventListener('focusin', remember);
    document.removeEventListener('pointerdown', press, true);
  };
}
