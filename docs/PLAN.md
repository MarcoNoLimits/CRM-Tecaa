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
- Documents, payments and stock change only through the database functions in `0005_shop.sql` and `0006_design_crm.sql`.
- The look and the wording are in `design/crm/`. French is the default language.

## Done
- Documents: quote, proforma, invoice, delivery note, credit note, each with its own yearly numbering.
- Quote or proforma to invoice, copy to a new document, lead to quote.
- A4 PDF, receipt printing, sending on WhatsApp, payment reminders on WhatsApp.
- Payments in parts, several payment methods, a wrong method can be corrected, unpaid list.
- Products with stock, low-stock warning and stock history. Scanning with the phone camera or a USB scanner;
  the name is looked up in Open Food Facts when the product is known there.
- Till for quick sales, dashboard with today's sales, French and English, phone layout.
- The design in `design/crm/` on every screen, on computer and phone.
- Discounts in % or money on a line and on the total, a price changed for one document only.
- Payment delay, credit limit and usual discount for each customer.
- Orders, transport notes, one invoice for several delivery notes, serial numbers for phones and computers.
- Import of products from Excel, CSV or a copied table, checked before saving and undone in one tap.
- Restock with suppliers, reports, closing the day, export to Excel.
- Demo at `/demo` with a full sample shop, running entirely in the browser.

## Next, in this order
1. **Make the real app work.** `0005_shop.sql` and `0006_design_crm.sql` passed their local tests but are not applied to Supabase yet, so only the demo works.
   - Restart the Supabase project if its API still answers 503 (this affects the other apps: ask the owner first).
   - In the API settings, expose `crm` and remove the old `fitter` entry.
   - Apply `0005_shop.sql`, then `0006_design_crm.sql`, then run the security advisors. Do this before publishing the new screens: they need both.
   - Allow `https://crm.tecaa.xyz` as a Google sign-in redirect.
   - Sign in for real, then create a product, a quote, an invoice and a payment.
2. **Selling without internet**, as an app installed on the phone (PWA). The door is open: every sale goes through
   `create_document`, with an id made in the browser, so sending the same sale twice records it once.
3. **Drafts**: save a document without issuing it, then finish or delete it.
4. **Logo** on the PDF, set in Settings.
5. **New shops**: a way to add a shop and invite its staff. Today each shop is added by hand in the database.
6. **Credit note for part of an invoice.** Today it cancels the whole invoice.
7. **Try it with one real shop** and fix what slows them down before adding anything else.

## Known limits
- Never tried on a real phone, with a real camera, scanner or receipt printer, nor against the real database.
- The form library (`zod`) and some development tools need major updates (`npm audit`). Nothing urgent: they only check what the user types.
- A percentage discount on an order split over several invoices can differ by 1 F in total.
- An order the customer only partly keeps stays open: there is no "close the order" yet.

## Waiting for the owner's decision
- Cancel a quote, an order or a delivery note made by mistake (today only invoices, with a credit note).
- Cost price: the last price paid (today) or an average. Profit: with VAT (today) or without.
- Deleting a product also deletes its stock history. Closing a day again replaces the first count without a trace.
- Everybody in a shop has the same rights, including prices and credit limits.
