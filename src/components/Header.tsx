import { useShop } from '../lib/shop'
import type { Route } from '../lib/route'
import { useThemeLook } from './Footer'
import { t } from '../lib/i18n'

export function Header({ route }: { route: Route }) {
  const { store, collections, cart, openCart, account } = useShop()
  const theme = store.theme ?? {}
  const look = useThemeLook()
  // Theme settings -> Menu picks collections in order; no choice yet = every collection
  const menu = theme.menu ? theme.menu.flatMap((slug) => collections.filter((c) => c.slug === slug)) : collections
  const active = (name: string, slug?: string) =>
    route.name === name && (!slug || (route.name === 'collection' && route.slug === slug)) ? 'active' : ''
  return (
    <>
      {theme.announcement ? <div className={`announcement sec-theme ${look}`}>{theme.announcement}</div> : null}
      <header className={`site-header sec-theme ${look}`}>
        <a className="logo" href="#/">
          {theme.logoUrl ? <img src={theme.logoUrl} alt={store.name} /> : store.name}
        </a>
        <nav aria-label={t('Main menu')}>
          <a href="#/" className={active('home')}>
            {t('Home')}
          </a>
          <a href="#/collections/all" className={active('collection', 'all')}>
            {t('Catalog')}
          </a>
          {menu.map((c) => (
            <a key={c.id} href={`#/collections/${c.slug}`} className={active('collection', c.slug)}>
              {c.name}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <a
            className="account-button"
            href="#/account"
            aria-label={account.session ? t('Account of {name}', { name: account.session.customer.name }) : t('Sign in')}
            title={account.session ? account.session.customer.name : t('Sign in')}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
            </svg>
          </a>
          <button type="button" className="cart-button" onClick={openCart} aria-label={t('Open cart, {count} items', { count: cart.count })}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M5 8h14l-1.2 11H6.2L5 8Z" />
              <path d="M9 8V6a3 3 0 0 1 6 0v2" />
            </svg>
            {cart.count > 0 ? <span className="cart-count">{cart.count}</span> : null}
          </button>
        </div>
      </header>
    </>
  )
}
