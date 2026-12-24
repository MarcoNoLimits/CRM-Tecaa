// Runs the design screens in a plain browser. A viewer only: never ship or copy this into the app.
// Each page holds its markup in #template and its behaviour in #logic (state + renderVals()).
const VOID = new Set(['img', 'input', 'br', 'hr']);
const SVG = 'http://www.w3.org/2000/svg';
const decode = (() => {
  const box = document.createElement('textarea');
  return (text) => (text.includes('&') ? ((box.innerHTML = text), box.value) : text);
})();

class DCLogic {
  constructor(props) { this.props = props; }
  setState(next) { Object.assign(this.state, next); this.redraw?.(); }
}

function parse(source) {
  const root = { kids: [] };
  const stack = [root];
  const token = /<!--[\s\S]*?-->|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|[^<]+/g;
  for (const m of source.matchAll(token)) {
    const top = stack[stack.length - 1];
    if (m[0].startsWith('<!--')) continue;
    if (m[1]) stack.pop();
    else if (m[2]) {
      const node = { tag: m[2], attrs: [...m[3].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map((a) => [a[1], decode(a[2] ?? '')]), kids: [] };
      top.kids.push(node);
      if (!m[4] && !VOID.has(m[2])) stack.push(node);
    } else if (m[0].trim() || !m[0].includes('\n')) top.kids.push({ text: decode(m[0]) });
  }
  return root.kids;
}

function look(path, scope) {
  if (path === 'true') return true;
  if (path === 'false') return false;
  return path.split('.').reduce((value, key) => (value == null ? value : value[key]), scope);
}
function fill(text, scope) {
  const whole = text.match(/^\{\{\s*([\w$.]+)\s*\}\}$/);
  if (whole) return look(whole[1], scope);
  return text.replace(/\{\{\s*([\w$.]+)\s*\}\}/g, (_, path) => look(path, scope) ?? '');
}

function draw(nodes, scope, parent, ns) {
  for (const node of nodes) {
    if (node.text !== undefined) { parent.append(String(fill(node.text, scope) ?? '')); continue; }
    const attr = Object.fromEntries(node.attrs);
    if (node.tag === 'sc-if') { if (fill(attr.value, scope)) draw(node.kids, scope, parent, ns); continue; }
    if (node.tag === 'sc-for') {
      (fill(attr.list, scope) ?? []).forEach((item, $index) => draw(node.kids, { ...scope, [attr.as]: item, $index }, parent, ns));
      continue;
    }
    if (node.tag === 'dc-import') { drawSidebar(attr.active, parent); continue; }
    const space = node.tag === 'svg' ? SVG : ns;
    const el = space ? document.createElementNS(space, node.tag) : document.createElement(node.tag);
    let value;
    for (const [name, raw] of node.attrs) {
      const v = fill(raw, scope);
      if (/^on[A-Z]/.test(name)) {
        const kind = name.slice(2).toLowerCase();
        const typing = kind === 'change' && (node.tag === 'textarea' || (node.tag === 'input' && !['checkbox', 'file'].includes(attr.type)));
        if (typeof v === 'function') el.addEventListener(typing ? 'input' : kind, v);
      } else if (name === 'value' && node.tag !== 'option') value = v ?? '';
      else if (['checked', 'disabled', 'hidden', 'selected'].includes(name)) el[name] = v === '' ? true : !!v;
      else if (name === 'href' && !space) el.setAttribute('href', String(v).replace('.dc.html', '.html'));
      else if (v != null) el.setAttribute(name, v);
    }
    draw(node.kids, scope, el, space);
    if (value !== undefined) el.value = value;
    parent.append(el);
  }
}

function drawSidebar(active, parent) {
  const logic = new window.SidebarLogic({ active });
  draw(window.SIDEBAR, logic.renderVals(), parent);
}

const where = (el, root) => { const path = []; for (let n = el; n && n !== root; n = n.parentNode) path.unshift([...n.parentNode.childNodes].indexOf(n)); return path; };

window.start = () => {
  const text = (id) => document.getElementById(id).textContent;
  const compile = (code) => new Function('DCLogic', `return (${code.trim()})`)(DCLogic);
  const app = document.getElementById('app');
  const template = parse(text('template'));
  if (window.SIDEBAR_SOURCE) {
    window.SIDEBAR = parse(window.SIDEBAR_SOURCE.markup);
    window.SidebarLogic = compile(window.SIDEBAR_SOURCE.logic);
  }
  const logic = new (compile(text('logic')))({});
  logic.redraw = () => {
    const active = app.contains(document.activeElement) ? document.activeElement : null;
    const path = active && where(active, app);
    let caret = null;
    try { caret = active?.selectionStart; } catch {}
    const page = document.createDocumentFragment();
    draw(template, logic.renderVals(), page);
    app.replaceChildren(page);
    const again = path?.reduce((n, i) => n?.childNodes[i], app);
    if (again?.focus) { again.focus({ preventScroll: true }); try { if (caret != null) again.setSelectionRange(caret, caret); } catch {} }
  };
  logic.redraw();
};
