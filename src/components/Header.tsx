import { useShop } from '../lib/shop'
import type { Route } from '../lib/route'
import { useThemeLook } from './Footer'
import { t } from '../lib/i18n'
import { NavDrawer, SearchBox } from '../builder/sections'

export function Header({ route }: { route: Route }) {
  const { store, collections } = useShop()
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
        <NavDrawer label={t('Main menu')} closeLabel={t('Close')}>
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
        </NavDrawer>
        <SearchBox placeholder={t('Search products')} />
      </header>
    </>
  )
}
