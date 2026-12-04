# Hula Storefront

Public storefront for Hula stores. Vite + React 19 + TypeScript. The store is resolved from the hostname
(`<slug>.localhost:5175` in development, a subdomain or custom domain in production).

## Run

```bash
npm install
npm run dev        # http://<store-slug>.localhost:5175 (VITE_API_URL in .env, default http://localhost:3000)
npm run build
```

## Features

- Home page from the page builder (published version), or a default home page
- Catalog and collections with filters/sort, product page with variants and **metafield specs**
- Cart drawer, discount codes, checkout (COD or VNPAY, flat or GHN shipping)
- **Customer accounts** (`#/account`): register, sign in, order history; checkout prefills the account
- **Theme settings** (`store.theme`): logo, announcement bar, menu, footer contact/social columns; header/footer use the home page palette (or the chosen one) and the accent colour
- **App blocks**: blocks of installed third-party apps render as sandboxed iframes (no `allow-same-origin`); settings go in the query string, the app resizes itself with `postMessage({ type: 'hula:resize', height })`
- **Vietnamese / English**: `lib/i18n.ts` `t('English text')` with `lib/vi.ts`; the store picks the language in Theme settings (`store.theme.language`, default Vietnamese). Shopper-facing backend errors are translated too
- **Account security**: forgot password (`#/account/reset/:token`), email confirmation (`#/account/verify/:token`, unlocks guest orders placed before registering), resend link; login lockout messages from the API
- **Sign in with Google**: "Tiếp tục với Google" button (only when the API reports `google/enabled`); the API callback returns to `#/account/google/:code`, exchanged for a session
- **B2B**: a signed-in wholesale customer sees wholesale prices everywhere (retail struck through); the server re-prices at checkout

Nested blocks (a `slot` field such as `Columns.items`) are rendered by `renderPage`, which turns the child list into a component like Puck does.

`src/builder/sections.tsx` and `sections.css` are identical copies of the admin's: change both.
