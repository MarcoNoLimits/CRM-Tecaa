# TECAA CRM design

The approved look and behaviour of the CRM. It replaces the dark "Linear" theme described in `AGENTS.md` and the older `design/prototype`.

| Here | What it is |
|---|---|
| `screens/*.html` | Every screen, clickable. Open one in a browser. Markup is in `#template`, behaviour in `#logic` |
| `apercus/*.png` | A picture of each screen, to compare against |
| `tokens.css` | Colours, fonts and corners, ready for `src/app.css` |
| `GLOSSAIRE.md` | The French wording to use everywhere |
| `brand/` | Logo files |
| `PROMPT.md` | The prompt for Claude Code |

`screens/_runtime.js` only makes the pages open in a browser. Don't copy it into the app.

## Principles

1. **Green is money. Purple is people.** Green: selling, charging, paid, in stock. Purple: customers' initials and lead tags, never a button.
2. **One green button per screen**: what the shopkeeper came to do. Everything else is a white button or plain green text.
3. **Few numbers.** One big amount per screen, then at most two or three smaller ones.
4. **Everyday words**, in French first. See `GLOSSAIRE.md`.
5. **Colour never speaks alone.** A status is always a word on a pale tint.
6. **It has to work with a thumb.** Anything you tap is at least 44px tall.

## Type

| Use | Font |
|---|---|
| The one big amount on a screen | Tomorrow 700, 40/48 |
| Screen and section titles, totals | Tomorrow 600, 24/32 |
| Buttons, field labels, names | Sora 600, 16/24 |
| Body | Sora 400, 16/24 |
| Tables, captions, tags | Sora 400, 14/20 |
| Amounts in columns, references, barcodes | JetBrains Mono 400, 13/20 |

Titles are upright. Amounts in tables align right. Numbers use a non-breaking space: `186 400 FCFA`.

## Layout

- Spacing: 4, 8, 12, 16, 24, 32, 40. Page padding 32 top, 40 sides (16 on a phone). Cards 24 inside.
- A 4px gradient line across the top, a 232px `#f8f8f8` menu, then the white page.
- Square corners and 1px lines. No shadows. Tags have a 2px corner.
- Work on the left, summary and main button in a panel on the right (about 320px), which drops below on a phone.
- On a phone, keep the app's bottom bar with the everyday screens, in these colours. Wide tables scroll inside their own box.

## Components (`screens/Components.html`)

- **Button**: 44px tall, 56px for the final action. Green; white with a `#767676` border; or plain green text. Dangerous: red text and border.
- **Field**: label above, 44px, `#767676` border. Error: red border plus a sentence saying how to fix it.
- **Tag**: 14/20 text, padding 2px 8px, coloured word on its pale tint.
- **Switch between 2 to 8 choices**: joined boxes. The chosen one has a green border, text and pale green fill.
- **Table**: `#f8f8f8` header, 1px lines between rows, names in 600.
- **Card for a product**: name, price, quantity left. In the sale: green border and pale green fill.
- **Person**: 40px square with initials, purple on pale purple.
- **Message**: a pale tinted block. Say what happened, then what to do.
- **Charts**: bars only, 24px wide, square, value written on each bar, no grid. The selected one is `#00791b`, the others `#7dba89`. Hover, focus and tap show the detail.
- **Icons**: lucide, `strokeWidth={1.5}`, next to a word.
- **Focus**: 2px green outline, 2px away.

## Screens

| Screen | Route | Notes |
|---|---|---|
| `Today` | `/dashboard` | Three key figures, two charts with one period switch, unpaid with Relancer, to reorder, latest sales |
| `Sell` | `/till` | Replaced by the owner's choice `design/vente/liste.html`: search first, lines in a table, payment on the right |
| `PhoneScan`, `PhoneReceipt` | `/till` on a phone | |
| `Products` | `/products` | Name, reference, barcode, price, quantity, status |
| `ProductNew` | `/products/new` | Reference created automatically. Extra details hidden behind one link |
| `ProductDetail` | `/products/:id` | Stock history linked to documents. Add, remove or count |
| `ProductImport`, `ProductImportCheck` | `/products/import` | One route, two steps. File, paste or empty table, then a check before saving |
| `Invoices` | `/documents` | Every document with its next step |
| `InvoiceNew` | `/documents/new` | Price changed for one document only, discounts in % or FCFA per line and on the total |
| `InvoiceDetail` | `/documents/:id` | Part payments, reminder, history |
| `Customers` | `/contacts` | Three debt figures, payment delay, credit limit, usual discount |
| `Leads` | `/pipeline` | Purple columns, green for won |
| `Restock` | `/restock` | Stock, buying price and selling price in one go |
| `Reports` | `/reports` | Sales, profit, best products, payment methods, closing the day |

Not drawn: login, companies, tasks, activities, settings, the command palette, a customer's page, drawers and dialogs. Build them from the same components.

## Where the design and the app differ

The app's data rules win. The design wins on looks, wording and flow.

- **Prices include tax.** `ProductNew` has a box that adds TVA to the price typed: it is only a calculator, and the price saved is the one the customer pays. Documents and receipts show one line, "dont TVA (18 %)", using `taxBreakdown()`. No line when the shop's rate is 0.
- **Document numbers** stay as the app makes them (`FA 2026/0042`), not `FAC-0142`.
- **Payment methods**: keep all six (Moov Money, Wave and card too), not only the three drawn.
- **Stock** moves with invoices and credit notes only. A delivery note does not move it.
- **An issued document is never edited or deleted.**
- People, products and amounts in the screens are made up.
