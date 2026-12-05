# Repository Guidelines

## Project Structure & Module Organization

ShopLedger is a CommonJS Node/Express application. `server.js` serves `public/` and mounts API routers from `routes/`. Keep HTTP handling in `routes/` and reusable business rules in `lib/` (pricing, tax, inventory, orders, ledger, invoices, and reports). `config.js` contains shop and application settings. `data/db.json` is the workshop sample database and the app's write target. If it is missing, the app reads `data/seed.json` until the first write. `public/` contains the HTML, browser JavaScript, and CSS. `test/` contains automated tests. See the [architecture diagram](docs/architecture.svg) for request flows and module relationships.

## Order and billing behavior

- Checkout and printable invoices share `pricing.computeTotals` for GST rates by HSN, pre-tax coupon discounts, coupon caps, and rounding. Invoices pass the stored order lines and coupon to that function.
- Order history compares dates as `YYYY-MM-DD` keys so it can sort newest first and apply inclusive date bounds. Khata settlements accept finite positive amounts and update the settled total and balance due.
- Sellable stock is physical stock minus wholesale reservations, floored at zero. Checkout sums repeated lines for each product and allows orders that use all sellable units.
- Cancellation restores physical stock using the `id` on each stored order line and preserves wholesale reservations. The cancelled status prevents a repeat request from restoring stock or reversing the Khata debit again.

## Build, Test, and Development Commands

- `npm install` installs dependencies from `package.json` and the lockfile.
- `npm start` runs `node server.js`; open `http://localhost:3000` (or the configured `PORT`).
- `npm test` runs the automated suite with Node's built-in test runner (`node --test`).

## Coding Style & Naming Conventions

Match the existing JavaScript style: CommonJS `require`/`module.exports`, two-space indentation, semicolons, single-quoted strings, and `var` declarations. Use descriptive camelCase names for functions and values; route modules and library files use lowercase names. Keep route handlers focused on request validation and orchestration, and place shared calculations in `lib/` rather than duplicating them.

## Testing Guidelines

Add regression tests in `test/` as `*.test.js` files. The suite covers invoice and checkout parity, order date sorting and filtering, Khata settlement arithmetic and route behavior, last-unit sales, repeated product lines, and cancellation restocking. Use isolated fixtures or a stubbed store for write paths so tests do not overwrite `data/db.json`. For manual checks of API or UI write paths, use a disposable copy of the sample database.

## Commit & Pull Request Guidelines

No Git history is available in this checkout to establish commit conventions. Use a short imperative subject, for example `Fix invoice GST slab calculation`. Pull requests should explain the user-visible change, list validation performed, link the related issue when available, and include screenshots for UI changes.

## Security & Data

Do not put real credentials or customer data in commits. Set `SHOPLEDGER_ADMIN_KEY` in the environment to enable admin export. Commit only workshop sample records in `data/db.json`. Preserve existing database fields unless a migration or compatibility plan is included.
