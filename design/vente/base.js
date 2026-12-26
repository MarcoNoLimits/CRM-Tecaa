// Shared by the three samples: one shop, the same customers and the same sums, so only the screens differ.
// Everything stays in this page. Classic script: defines the global `V`.
const V = (() => {
  // id, name, type, price, buying price, left, serial prefix, short words people really type
  const P = [
    ['cable', 'Câble USB-C 1 m', 'Accessoires', 1500, 650, 64], ['charg', 'Chargeur USB-C 25 W', 'Accessoires', 5000, 2900, 27],
    ['coque', 'Coque de téléphone', 'Accessoires', 2000, 750, 48], ['verre', 'Protection d’écran en verre', 'Accessoires', 1500, 450, 71],
    ['tel64', 'Téléphone 4G 64 Go', 'Téléphones et tablettes', 68000, 59000, 4, 'TEL'], ['ecout', 'Écouteurs filaires USB-C', 'Accessoires', 2500, 1300, 33],
    ['pc14', 'PC portable 14 pouces, 8 Go, SSD 256 Go', 'Ordinateurs', 245000, 215000, 5, 'PCP'], ['souris', 'Souris USB', 'Accessoires', 2500, 1400, 22],
    ['recon', 'PC portable reconditionné 14 pouces, 8 Go, SSD 256 Go', 'Ordinateurs', 145000, 120000, 3, 'PCR'], ['cle32', 'Clé USB 32 Go', 'Accessoires', 4000, 2700, 6],
    ['tel128', 'Téléphone 4G 128 Go', 'Téléphones et tablettes', 95000, 83000, 3, 'TEL'], ['touches', 'Téléphone à touches, 2 SIM', 'Téléphones et tablettes', 12500, 9800, 5, 'TEL'],
    ['papier', 'Papier A4, 500 feuilles', 'Imprimantes et encre', 3500, 2900, 41], ['hdmi', 'Câble HDMI 2 m', 'Accessoires', 3000, 1600, 19],
    ['noir', 'Encre noire 70 ml', 'Imprimantes et encre', 6500, 4300, 16], ['ondu', 'Onduleur 650 VA', 'Énergie', 42500, 35000, 4, 'OND'],
    ['chpc', 'Chargeur PC portable 65 W', 'Accessoires', 12500, 8000, 2], ['sansfil', 'Souris sans fil', 'Accessoires', 5000, 3000, 14],
    ['sacoche', 'Sacoche PC portable 15,6 pouces', 'Accessoires', 9000, 5800, 9], ['toner', 'Toner noir compatible', 'Imprimantes et encre', 17500, 12000, 4],
    ['r4g', 'Routeur 4G Wi-Fi', 'Réseau', 35000, 28500, 3, 'RTR'], ['ssd512', 'SSD 512 Go SATA', 'Composants et stockage', 37500, 30000, 7],
    ['ram8', 'RAM 8 Go DDR4 PC portable', 'Composants et stockage', 22500, 17500, 6], ['multi', 'Multiprise parafoudre 6 prises', 'Énergie', 8500, 5600, 12],
    ['impr', 'Imprimante jet d’encre 3 en 1', 'Imprimantes et encre', 75000, 64000, 2, 'IMP'], ['ecran', 'Écran 22 pouces Full HD', 'Ordinateurs', 65000, 54000, 3, 'ECR'],
    ['batt', 'Batterie externe 20 000 mAh', 'Énergie', 15000, 10500, 8], ['carte', 'Carte mémoire 64 Go', 'Accessoires', 5500, 3800, 0],
  ];
  const words = { charg: 'chargeur telephone', cable: 'cable type c', pc14: 'laptop ordinateur', recon: 'laptop occasion ordinateur', tel64: 'portable smartphone', tel128: 'portable smartphone', cle32: 'flash disk', ondu: 'ups', r4g: 'modem box', verre: 'glass' };
  const products = P.map(([id, name, type, price, cost, stock, prefix], i) => ({
    id, name, type, price, cost, stock, rank: i, ref: `SI-${String(i + 1).padStart(3, '0')}`, words: words[id] ?? '',
    serials: prefix ? Array.from({ length: stock }, (_, n) => `${prefix}-26-${String(i * 7 + n + 11).padStart(4, '0')}`) : null,
  }));
  // Goes well with: suggested once, never pushed.
  const goesWith = { pc14: ['sacoche', 'souris'], recon: ['sacoche', 'souris'], tel64: ['coque', 'verre'], tel128: ['coque', 'verre'], impr: ['noir', 'papier'], ondu: ['multi'] };
  const customers = [
    { id: 'c1', name: 'Mariam Coulibaly', phone: '70 00 00 11', owes: 35000, late: 1, limit: 150000, days: 15, discount: 0, last: [['charg', 1], ['cable', 2]], lastDate: '12 décembre', prices: {} },
    { id: 'c2', name: 'Cabinet Mandé Conseil', phone: '20 00 00 24', owes: 240000, late: 0, limit: 1000000, days: 30, discount: 5, last: [['pc14', 2], ['souris', 2], ['ondu', 1]], lastDate: '28 novembre', prices: { pc14: 238000 } },
    { id: 'c3', name: 'Oumar Diarra', phone: '70 00 00 37', owes: 0, late: 0, limit: 0, days: 0, discount: 0, last: [['tel64', 1]], lastDate: '3 décembre', prices: {} },
    { id: 'c4', name: 'École Les Étoiles', phone: '20 00 00 45', owes: 0, late: 0, limit: 1000000, days: 30, discount: 0, last: [['toner', 3], ['papier', 10]], lastDate: '9 décembre', prices: { toner: 16500 } },
    { id: 'c5', name: 'Fatoumata Keïta', phone: '70 00 00 52', owes: 12500, late: 0, limit: 100000, days: 7, discount: 0, last: [['touches', 1]], lastDate: '20 décembre', prices: {} },
  ];
  const methods = ['Espèces', 'Orange Money', 'Wave', 'Moov Money', 'Carte', 'Virement'];

  const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ph/g, 'f').replace(/[’']/g, ' ');
  /** 1 500 with non-breaking spaces. */
  const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  const money = (n) => `${num(n)}\u00a0FCFA`;
  const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const product = (id) => products.find((p) => p.id === id);
  const customer = (id) => customers.find((c) => c.id === id) ?? null;
  const initials = (name) => name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  /** Off by one letter still finds it: "chargeur", "chargeure", "chargur". */
  const near = (a, b) => {
    if (b.startsWith(a)) return true;
    if (a.length < 4) return false;
    const w = b.slice(0, a.length + 1);
    let row = Array.from({ length: w.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= w.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === w[j - 1] ? 0 : 1));
      row = next;
    }
    return Math.min(...row.slice(-3)) <= 1;
  };
  /** Best sellers first, sold out last. Also finds the free serial number typed or scanned. */
  const find = (text = '', type = '') => {
    const asked = plain(text).split(/\s+/).filter(Boolean);
    const exact = products.filter((p) => p.ref.toLowerCase() === text.trim().toLowerCase());
    if (exact.length) return exact;
    return products
      .filter((p) => !type || p.type === type)
      .filter((p) => {
        const known = plain(`${p.name} ${p.words} ${p.ref}`).split(/[\s,]+/);
        return asked.every((w) => known.some((k) => near(w, k))) || p.serials?.some((s) => plain(s) === plain(text).trim());
      })
      .sort((a, b) => (a.stock === 0) - (b.stock === 0) || a.rank - b.rank);
  };
  const serialOf = (text) => {
    for (const p of products) { const s = p.serials?.find((x) => plain(x) === plain(text).trim()); if (s) return { product: p, serial: s }; }
    return null;
  };

  const blank = () => ({ lines: [], customer: null, discount: 0, discountUnit: '%', method: 'Espèces', paidNow: null, days: null, method2: null });
  let sale = blank(), held = [], last = null, seq = 431, quotes = 58, uid = 0;
  const listeners = [];
  const changed = () => listeners.forEach((f) => f());
  /** Sums of the sale. `paid` is what is given now; `rest` goes on credit; `change` is given back. */
  const sums = () => {
    const gross = sale.lines.reduce((s, l) => s + l.price * l.qty, 0);
    const off = Math.min(gross, sale.discountUnit === '%' ? Math.round(gross * sale.discount / 100) : sale.discount);
    const total = gross - off, given = sale.paidNow ?? total;
    return { gross, off, total, given, paid: Math.min(given, total), rest: Math.max(0, total - given), change: Math.max(0, given - total), count: sale.lines.reduce((s, l) => s + l.qty, 0) };
  };
  const V = {
    products, customers, methods, goesWith, types: [...new Set(products.map((p) => p.type))].sort((a, b) => a.localeCompare(b)),
    num, money, esc, product, customer, initials, find, serialOf, sums,
    get sale() { return sale; }, get held() { return held; }, get last() { return last; },
    onChange(f) { listeners.push(f); },
    set(values) { Object.assign(sale, values); changed(); },
    qtyOf: (id) => sale.lines.filter((l) => l.id === id).reduce((s, l) => s + l.qty, 0),
    /** Adds one. Returns false when none is left. With a serial, that very piece. */
    add(id, serial) {
      const p = product(id); last = null;
      let line = sale.lines.find((l) => l.id === id);
      if (serial && line?.serials.includes(serial)) return false;
      if (serial && line && line.serials.length < line.qty) { line.serials.push(serial); changed(); return true; }
      if ((line?.qty ?? 0) >= p.stock) return false;
      if (!line) sale.lines.push(line = { key: ++uid, id, name: p.name, price: customer(sale.customer)?.prices[id] ?? p.price, qty: 0, serials: [] });
      line.qty++;
      if (serial) line.serials.push(serial);
      else if (p.serials?.length === line.qty) line.serials = [...p.serials]; // only one choice left: no question
      changed(); return true;
    },
    /** A repair, an installation: a name and a price, no stock. */
    addFree(name, price) { last = null; sale.lines.push({ key: ++uid, id: null, name, price, qty: 1, serials: [] }); changed(); },
    line: (key) => sale.lines.find((l) => l.key === key),
    setQty(key, qty) {
      const l = V.line(key); if (!l) return;
      l.qty = Math.max(0, Math.min(qty, l.id ? product(l.id).stock : 99)); l.serials = l.serials.slice(0, l.qty);
      if (l.qty === 0) sale.lines = sale.lines.filter((x) => x !== l);
      changed();
    },
    setPrice(key, price) { V.line(key).price = Math.max(0, price); changed(); },
    toggleSerial(key, serial) {
      const l = V.line(key);
      if (l.serials.includes(serial)) l.serials = l.serials.filter((s) => s !== serial);
      else if (l.serials.length < l.qty) l.serials.push(serial);
      else l.serials = [...l.serials.slice(1), serial];
      changed();
    },
    /** True when sold under what the shop paid for it. */
    loses: (l) => Boolean(l.id) && l.price < product(l.id).cost,
    needsSerial: (l) => Boolean(l.id && product(l.id).serials) && l.serials.length < l.qty,
    choose(id) {
      // Lines still at the normal price follow the customer's own prices, and back.
      const before = customer(sale.customer)?.prices ?? {}, now = customer(id)?.prices ?? {};
      for (const l of sale.lines) if (l.id && l.price === (before[l.id] ?? product(l.id).price)) l.price = now[l.id] ?? product(l.id).price;
      sale.customer = id; sale.discount = customer(id)?.discount ?? 0; sale.discountUnit = '%'; changed(); },
    again(id) { for (const [p, q] of customer(id).last) for (let i = 0; i < q; i++) V.add(p); },
    hold() { if (sale.lines.length) { held.push({ ...sale, at: new Date() }); sale = blank(); changed(); } },
    resume(i) { const [back] = held.splice(i, 1); if (sale.lines.length) held.push({ ...sale, at: new Date() }); const { at, ...rest } = back; sale = rest; changed(); },
    empty() { sale = blank(); changed(); },
    /** Notes worth offering in cash: the exact amount, then the next ones up. At most four. */
    notes(total) {
      const up = [1000, 2000, 5000, 10000].map((n) => Math.ceil(total / n) * n);
      return total ? [...new Set([total, ...up, ...(total < 10000 ? [10000] : [])])].sort((a, b) => a - b).slice(0, 4) : [];
    },
    due(days) { const d = new Date(); d.setDate(d.getDate() + days); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }); },
    /** What stops the sale, in words, or null. */
    problem() {
      const s = sums(), c = customer(sale.customer);
      if (!sale.lines.length) return 'Ajoutez au moins un produit.';
      const l = sale.lines.find(V.needsSerial); if (l) return `Choisissez le numéro de série : ${l.name}.`;
      if (s.rest > 0 && !c) return 'Choisissez le client qui paiera le reste plus tard.';
      if (s.rest > 0 && c.owes + s.rest > c.limit) return c.limit ? `${c.name} dépasserait sa limite de crédit de ${money(c.limit)}.` : `${c.name} n’a pas de crédit autorisé.`;
      return null;
    },
    /** kind: 'vente' or 'devis'. */
    finish(kind = 'vente') {
      if (kind === 'devis') sale.paidNow = null;
      const s = sums(), c = customer(sale.customer);
      last = { ...sale, ...s, kind, number: `${kind === 'devis' ? 'DV' : 'FA'} 2026/${String(kind === 'devis' ? quotes++ : seq++).padStart(4, '0')}`, customerName: c?.name ?? null, due: s.rest > 0 ? V.due(sale.days ?? c.days) : null };
      if (kind === 'vente') { if (c) c.owes += s.rest; for (const l of sale.lines) if (l.id) { const p = product(l.id); p.stock -= l.qty; if (p.serials) p.serials = p.serials.filter((x) => !l.serials.includes(x)); } }
      sale = blank(); changed();
    },
    next() { last = null; changed(); },
    icon: (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`,
    /** Puts the app's menu in <div class="menu">. */
    menu() {
      const items = [['home', 'Aujourd’hui'], ['cart', 'Vendre'], ['box', 'Produits'], ['file', 'Factures'], ['users', 'Clients'], ['board', 'Prospects', 1], ['truck', 'Réappro', 1], ['chart', 'Rapports', 1]];
      document.querySelector('.menu').innerHTML = `<img src="logo.svg" alt="TECAA"><nav aria-label="Menu principal">${items.map(([i, n, wide]) => `<a href="#vente" ${n === 'Vendre' ? 'aria-current="page"' : ''} class="${wide ? 'wide' : ''}">${V.icon(i)}${n}</a>`).join('')}</nav>`;
    },
  };
  const ICONS = {
    home: '<path d="M3 10l9-7 9 7v11h-6v-7H9v7H3z"/>', cart: '<circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M2 3h3l3 12h11l2-8H6"/>', box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
    file: '<path d="M14 2H5v20h14V7zM14 2v5h5M9 13h6M9 17h6"/>', users: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a4 4 0 014-4h6a4 4 0 014 4v2M16 4a4 4 0 010 8M22 21v-2a4 4 0 00-3-3.8"/>', board: '<path d="M3 4h5v16H3zM10 4h5v10h-5zM17 4h4v13h-4z"/>',
    truck: '<path d="M2 5h12v12H2zM14 9h4l4 4v4h-8z"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/>', chart: '<path d="M3 3v18h18M8 17v-5M13 17V8M18 17v-8"/>', scan: '<path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3M8 8v8M12 8v8M16 8v8"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', pause: '<path d="M8 5v14M16 5v14"/>', check: '<path d="M4 12l5 5L20 6"/>', down: '<path d="M6 9l6 6 6-6"/>', back: '<path d="M15 5l-7 7 7 7"/>', again: '<path d="M4 12a8 8 0 108-8H5M8 1L5 4l3 3"/>', chat: '<path d="M21 11.5a8.5 8.5 0 01-12.5 7.5L3 21l2-5.500A8.500 8.500 0 1121 11.500z"/>', print: '<path d="M6 9V3h12v6M6 17H3v-8h18v8h-3M7 14h10v7H7z"/>',
  };
  return V;
})();
