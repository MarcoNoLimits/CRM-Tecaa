# Plan

CRM Tecaa is growing into a simple invoicing and stock app for shops, in the spirit of Cegid Vendus,
with the leads and customer follow-up kept inside. First users: shops with stock, probably in Mali first.

What should make it better than Vendus: **much simpler to use**, and **receipts and reminders on WhatsApp**.

## Rules
- Keep it modest. No loyalty cards, restaurant mode, recurring billing or other extras unless the owner asks.
- Tax certification and other legal requirements are parked. Don't claim the app is certified.
- The CRM only ever touches the `crm` schema. The Supabase project is shared with other apps.
- French and English for every text. Prices include tax. Default currency is FCFA (XOF).
- An issued document is never edited or deleted. A credit note cancels an invoice.
- Documents, payments and stock change only through the database functions in `0005_shop.sql`.

## Done
- Documents: quote, proforma, invoice, delivery note, credit note, each with its own yearly numbering.
- Quote or proforma to invoice, copy to a new document, lead to quote.
- A4 PDF, receipt printing, sending on WhatsApp, payment reminders on WhatsApp.
- Payments in parts, several payment methods, a wrong method can be corrected, unpaid list.
- Products with stock, low-stock warning and stock history. Scanning with the phone camera or a USB scanner;
  the name is looked up in Open Food Facts when the product is known there.
- Till for quick sales, dashboard with today's sales, French and English, phone layout.
- Demo at `/demo` with a full sample shop, running entirely in the browser.

## Next, in this order
1. **Make the real app work.** `0005_shop.sql` passed its local tests but is not applied to Supabase yet, so only the demo works.
   - Restart the Supabase project if its API still answers 503 (this affects the other apps: ask the owner first).
   - In the API settings, expose `crm` and remove the old `fitter` entry.
   - Apply `0005_shop.sql`, then run the security advisors.
   - Allow `https://crm.tecaa.xyz` as a Google sign-in redirect.
   - Sign in for real, then create a product, a quote, an invoice and a payment.
2. **Drafts**: save a document without issuing it, then finish or delete it.
3. **Logo** on the PDF, set in Settings.
4. **Import products from Excel or CSV**, with a preview before saving.
5. **New shops**: a way to add a shop and invite its staff. Today each shop is added by hand in the database.
6. **Credit note for part of an invoice.** Today it cancels the whole invoice.
7. **Try it with one real shop** and fix what slows them down before adding anything else.
