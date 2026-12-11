import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { apiRequest, useQuery } from './lib/api'
import { formatMoney } from './lib/format'
import { useRoute } from './lib/route'
import { ShopContext } from './lib/shop'
import type { Collection, Product, PublishedPage, Store } from './lib/types'
import { accentVars } from './builder/sections'
import type { InstalledApp } from './builder/sections'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { CollectionPage } from './pages/CollectionPage'
import { BuilderPage } from './pages/BuilderPage'
import { HomePage } from './pages/HomePage'
import { ProductPage } from './pages/ProductPage'
import './App.css'
import { setLang, t } from './lib/i18n'

// fashion.localhost / fashion.example.com -> resolve store by host; plain localhost/IP -> manual slug form
const storeHost = /^[\d.]+$/.test(location.hostname) || !location.hostname.includes('.') ? null : location.hostname

function App() {
  const [slug, setSlug] = useState(() => localStorage.getItem('hula.storefront.slug') ?? '')
  const [input, setInput] = useState(slug)
  const storeQuery = useQuery<Store | null>(
    ['store', storeHost ?? slug],
    () => apiRequest<Store>(storeHost ? `/stores/by-host/${storeHost}` : `/stores/${slug}`),
    { enabled: Boolean(storeHost ?? slug), initialData: null },
  )

  function openStore(e: FormEvent) {
    e.preventDefault()
    setSlug(input.trim())
    localStorage.setItem('hula.storefront.slug', input.trim())
  }
  const changeStore = storeHost
    ? undefined
    : () => {
        setSlug('')
        localStorage.removeItem('hula.storefront.slug')
      }

  if (!storeQuery.data) {
    return (
      <main className="landing">
        <h1>{storeQuery.isLoading ? t('Loading store...') : t('Open a store')}</h1>
        {storeQuery.error ? <p className="error">{storeQuery.error}</p> : null}
        {storeHost ? null : (
          <form onSubmit={openStore} className="inline-form">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('store slug')} aria-label={t('Store slug')} />
            <button type="submit" className="btn">
              {t('Open')}
            </button>
          </form>
        )}
      </main>
    )
  }
  // before anything of the shop renders, so every t() below uses the store's language
  setLang(storeQuery.data.theme?.language ?? 'vi')
  if (storeQuery.data.status === 'SUSPENDED') {
    return (
      <main className="landing">
        <h1>{storeQuery.data.name}</h1>
        <p>{t('This store is temporarily closed. Please come back later.')}</p>
        {changeStore ? (
          <button type="button" className="btn" onClick={changeStore}>
            {t('Open another store')}
          </button>
        ) : null}
      </main>
    )
  }
  // key: a different store starts with fresh state
  return <Shop key={storeQuery.data.id} store={storeQuery.data} onChangeStore={changeStore} />
}

function Shop({ store, onChangeStore }: { store: Store; onChangeStore?: () => void }) {
  const route = useRoute()
  const [look, setLook] = useState<Record<string, unknown>>()

  const productsQuery = useQuery<Product[]>(['products', store.slug], () => apiRequest(`/stores/${store.slug}/products`), { initialData: [] })
  const collectionsQuery = useQuery<Collection[]>(['collections', store.slug], () => apiRequest(`/stores/${store.slug}/collections`), { initialData: [] })
  const homeQuery = useQuery<PublishedPage | null>(['site-page', store.slug, 'home'], () => apiRequest(`/stores/${store.slug}/site/home`), {
    initialData: null,
  })
  const appsQuery = useQuery<InstalledApp[]>(['apps', store.slug], () => apiRequest(`/stores/${store.slug}/apps`), { initialData: [] })
  // Theme settings accent colour on <html>, so builder sections and the themed header/footer pick it up
  useEffect(() => {
    const vars = accentVars(store.theme?.accent)
    const root = document.documentElement
    root.classList.toggle('has-accent', !!vars)
    for (const [key, value] of Object.entries(vars ?? {})) root.style.setProperty(key, value)
  }, [store.theme?.accent])
  const products = useMemo(() => productsQuery.data.filter((p) => p.status === 'ACTIVE' && p.variants.length > 0), [productsQuery.data])

  useEffect(() => {
    // home and builder pages: BuilderPage sets title + meta from the page's SEO fields
    if (route.name === 'search') document.title = `${route.q} – ${store.name}`
    if (route.name !== 'collection') return
    const name = collectionsQuery.data.find((c) => c.slug === route.slug)?.name ?? t('Catalog') // "all" -> Catalog
    document.title = `${name} – ${store.name}`
  }, [route, store.name, collectionsQuery.data])

  return (
    <ShopContext.Provider
      value={{
        store,
        products,
        productsLoading: productsQuery.isLoading,
        collectionsLoading: collectionsQuery.isLoading,
        collections: collectionsQuery.data,
        money: (amount) => formatMoney(amount, store.currency),
        home: { page: homeQuery.error ? null : homeQuery.data, loading: homeQuery.isLoading },
        apps: appsQuery.data,
        look,
        setLook,
      }}
    >
      {/* a published "header" / "footer" page (drag-and-drop in the admin) replaces the Theme settings ones */}
      <div className="site-layout-header">
        <BuilderPage slug="header" fallback={<Header route={route} />} loadingView={null} />
      </div>
      <main className="page">
        {productsQuery.error ? <p className="error">{productsQuery.error}</p> : null}
        {route.name === 'collection' ? <CollectionPage slug={route.slug} /> : null}
        {route.name === 'search' ? <CollectionPage key={route.q} slug="all" q={route.q} /> : null}
        {route.name === 'product' ? <ProductPage id={route.id} /> : null}
        {route.name === 'home' ? <BuilderPage slug="home" fallback={<HomePage />} /> : null}
        {route.name === 'page' ? (
          <BuilderPage key={route.slug} slug={route.slug} fallback={<p className="error center">{t('Page not found.')}</p>} />
        ) : null}
      </main>
      <BuilderPage slug="footer" fallback={<Footer onChangeStore={onChangeStore} />} loadingView={null} />
    </ShopContext.Provider>
  )
}

export default App
