// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { shortcutFor } from './shortcuts';

function press(key: string, on: Element = document.body, options: KeyboardEventInit = {}) {
  let result: ReturnType<typeof shortcutFor> = null;
  const listen = (event: KeyboardEvent) => {
    result = shortcutFor(event);
  };
  window.addEventListener('keydown', listen);
  on.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...options }));
  window.removeEventListener('keydown', listen);
  return result;
}

describe('shortcutFor', () => {
  beforeEach(() => {
    document.body.innerHTML = '<input><textarea></textarea><select></select><p contenteditable="true"><b>text</b></p><button>Go</button>';
  });

  it('opens a form with one letter', () => {
    expect(press('c')).toBe('contact');
    expect(press('d')).toBe('deal');
    expect(press('t', document.querySelector('button')!)).toBe('task');
    expect(press('z')).toBeNull();
  });

  it('stays quiet while typing', () => {
    for (const field of ['input', 'textarea', 'select', '[contenteditable] b']) {
      expect(press('c', document.querySelector(field)!), field).toBeNull();
    }
  });

  it('stays quiet with a panel or menu open', () => {
    for (const role of ['dialog', 'menu', 'listbox']) {
      const open = document.createElement('div');
      open.setAttribute('role', role);
      document.body.append(open);
      expect(press('d'), role).toBeNull();
      open.remove();
    }
  });

  it('leaves the browser its own shortcuts, and a key held down', () => {
    expect(press('c', document.body, { ctrlKey: true })).toBeNull();
    expect(press('t', document.body, { metaKey: true })).toBeNull();
    expect(press('d', document.body, { altKey: true })).toBeNull();
    expect(press('c', document.body, { repeat: true })).toBeNull();
  });

  it('opens the search with Ctrl K, also from a field', () => {
    expect(press('k', document.querySelector('input')!, { ctrlKey: true })).toBe('search');
    expect(press('K', document.body, { metaKey: true })).toBe('search');
    expect(press('k')).toBeNull();
  });
});
