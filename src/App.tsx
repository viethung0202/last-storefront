import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { apiRequest, useQuery } from './lib/api'
import { formatMoney, readStorage } from './lib/format'
import { useRoute } from './lib/route'
import { ShopContext, useAccount, useCart, useDiscount } from './lib/shop'
import type { Collection, LastOrder, Product, PublishedPage, Store } from './lib/types'
import { accentVars } from './builder/sections'
import type { InstalledApp } from './builder/sections'
import { CartDrawer } from './components/CartDrawer'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { AccountPage } from './pages/AccountPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { CollectionPage } from './pages/CollectionPage'
import { BuilderPage } from './pages/BuilderPage'
import { HomePage, LastOrder as LastOrderPanel } from './pages/HomePage'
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
  // key: a different store starts with a fresh cart/discount state
  return <Shop key={storeQuery.data.id} store={storeQuery.data} onChangeStore={changeStore} />
}

function Shop({ store, onChangeStore }: { store: Store; onChangeStore?: () => void }) {
  const route = useRoute()
  const [drawer, setDrawer] = useState(route.name === 'cart')
  const [lastOrder, setLastOrderState] = useState<LastOrder | null>(() => readStorage('hula.lastOrder'))

  const productsQuery = useQuery<Product[]>(['products', store.slug], () => apiRequest(`/stores/${store.slug}/products`), { initialData: [] })
  const collectionsQuery = useQuery<Collection[]>(['collections', store.slug], () => apiRequest(`/stores/${store.slug}/collections`), { initialData: [] })
  const account = useAccount(store.slug)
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
  const b2b = Number(account.session?.customer.b2bDiscount ?? 0)
  // B2B shopper: wholesale price everywhere (cards, cart, checkout), retail shown struck through.
  // Same rounding as OrderService.price, which re-prices on the server anyway.
  const products = useMemo(() => {
    const active = productsQuery.data.filter((p) => p.status === 'ACTIVE' && p.variants.length > 0)
    if (!b2b) return active
    const factor = 1 - b2b / 100
    return active.map((p) => ({
      ...p,
      variants: p.variants.map((v) => ({
        ...v,
        price: (Math.round(Number(v.price) * factor * 100) / 100).toFixed(2),
        compareAtPrice: v.compareAtPrice && Number(v.compareAtPrice) > Number(v.price) ? v.compareAtPrice : v.price,
      })),
    }))
  }, [productsQuery.data, b2b])

  const cart = useCart(store.slug, products)
  const discount = useDiscount(store.slug, cart.subtotal)

  // #/cart is a deep link to the drawer; fold it back to home so the URL is shareable once
  useEffect(() => {
    if (route.name === 'cart') {
      setDrawer(true)
      location.hash = '#/'
    }
  }, [route.name])
  useEffect(() => {
    if (route.name === 'home' || route.name === 'checkout') document.title = store.name
    else if (route.name === 'collection') document.title = `${t('Catalog')} – ${store.name}`
    else if (route.name === 'account') document.title = `${t('Account')} – ${store.name}`
  }, [route, store.name])

  return (
    <ShopContext.Provider
      value={{
        store,
        products,
        productsLoading: productsQuery.isLoading,
        collectionsLoading: collectionsQuery.isLoading,
        collections: collectionsQuery.data,
        money: (amount) => formatMoney(amount, store.currency),
        cart,
        discount,
        openCart: () => setDrawer(true),
        refetchProducts: productsQuery.refetch,
        lastOrder,
        setLastOrder: (order) => {
          setLastOrderState(order)
          localStorage.setItem('hula.lastOrder', JSON.stringify(order))
        },
        account,
        home: { page: homeQuery.error ? null : homeQuery.data, loading: homeQuery.isLoading },
        apps: appsQuery.data,
      }}
    >
      <Header route={route} />
      <main className="page">
        {productsQuery.error ? <p className="error">{productsQuery.error}</p> : null}
        {route.name === 'collection' ? <CollectionPage slug={route.slug} /> : null}
        {route.name === 'product' ? <ProductPage id={route.id} /> : null}
        {route.name === 'checkout' ? <CheckoutPage /> : null}
        {route.name === 'account' ? <AccountPage key={route.token ?? ''} action={route.action} token={route.token} /> : null}
        {route.name === 'home' || route.name === 'cart' ? (
          <>
            <LastOrderPanel />
            <BuilderPage slug="home" fallback={<HomePage />} />
          </>
        ) : null}
        {route.name === 'page' ? (
          <BuilderPage key={route.slug} slug={route.slug} fallback={<p className="error center">{t('Page not found.')}</p>} />
        ) : null}
      </main>
      <Footer onChangeStore={onChangeStore} />
      <CartDrawer open={drawer} onClose={() => setDrawer(false)} />
    </ShopContext.Provider>
  )
}

export default App
