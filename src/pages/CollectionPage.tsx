import { useState } from 'react'
import { apiRequest, useQuery } from '../lib/api'
import { minPrice } from '../lib/format'
import { useShop } from '../lib/shop'
import { ProductCard } from '../components/ProductCard'
import { Specs } from '../components/Specs'
import { BuilderPage } from './BuilderPage'
import type { Product } from '../lib/types'
import { t } from '../lib/i18n'

type Sort = 'newest' | 'name-asc' | 'name-desc' | 'price-asc' | 'price-desc'
const COMPARE: Record<Sort, (a: Product, b: Product) => number> = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  'name-asc': (a, b) => a.name.localeCompare(b.name, 'vi'),
  'name-desc': (a, b) => b.name.localeCompare(a.name, 'vi'),
  'price-asc': (a, b) => minPrice(a) - minPrice(b),
  'price-desc': (a, b) => minPrice(b) - minPrice(a),
}

// slug "all" = whole catalog; q = search words (#/search/...): the backend search (accent-insensitive, ACTIVE only) picks
// the products, then tag/category/stock filters and sorting are client-side like on a collection.
export function CollectionPage({ slug, q }: { slug: string; q?: string }) {
  const { store, products: all, collections, productsLoading: allLoading, collectionsLoading } = useShop()
  const found = useQuery<Product[]>(['search', store.slug, q], () => apiRequest(`/stores/${store.slug}/products/search?q=${encodeURIComponent(q ?? '')}`), {
    enabled: !!q,
    initialData: [],
  })
  const products = q ? found.data.filter((p) => p.variants.length > 0) : all
  const productsLoading = q ? found.isLoading : allLoading
  const [sort, setSort] = useState<Sort>('newest')
  const [tag, setTag] = useState('')
  const [category, setCategory] = useState('')
  const [inStock, setInStock] = useState(false)
  const [minP, setMinP] = useState('')
  const [maxP, setMaxP] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const collection = slug === 'all' ? null : collections.find((c) => c.slug === slug)
  if (slug !== 'all' && !collection && collectionsLoading) return <p className="muted center">{t('Loading...')}</p>
  if (slug !== 'all' && !collection) {
    return (
      <section className="section">
        <h1>{t('Collection not found')}</h1>
        <a href="#/collections/all">{t('Back to catalog')}</a>
      </section>
    )
  }

  const inCollection = products
    .filter((p) => !collection || p.collections.some((x) => x.collection.id === collection.id))
  const tags = [...new Set(inCollection.flatMap((p) => p.tags))].sort()
  // only categories present in this collection, so no option leads to an empty grid
  const categories = [...new Map(inCollection.flatMap((p) => (p.category ? [[p.category.slug, p.category.name] as const] : []))).entries()]
  const shown = inCollection
    .filter((p) => !tag || p.tags.includes(tag))
    .filter((p) => !category || p.category?.slug === category)
    .filter((p) => !inStock || p.variants.some((v) => v.stock > 0))
    .filter((p) => (!minP || minPrice(p) >= Number(minP)) && (!maxP || minPrice(p) <= Number(maxP)))
    .sort(COMPARE[sort])

  const view = (specs: boolean) => (
    <section className="section">
      <h1>{q ? t('Results for "{q}"', { q }) : (collection?.name ?? t('Catalog'))}</h1>
      {specs && collection ? <Specs owner="COLLECTION" values={collection.metafields} /> : null}
      <div className="shop-layout">
        {/* filter sidebar: left column on desktop, a slide-in drawer on phones */}
        <aside className={filtersOpen ? 'shop-filters open' : 'shop-filters'} aria-label={t('Filters')}>
          <div className="shop-filters-head">
            <strong>{t('Filters')}</strong>
            <button type="button" className="ghost shop-filters-close" onClick={() => setFiltersOpen(false)} aria-label={t('Close')}>
              ✕
            </button>
          </div>
          {!q && collections.length > 0 ? (
            <div className="shop-filter">
              <h3>{t('Collections')}</h3>
              <ul>
                <li>
                  <a href="#/collections/all" className={slug === 'all' ? 'active' : undefined}>{t('All products')}</a>
                </li>
                {collections.map((c) => (
                  <li key={c.id}>
                    <a href={`#/collections/${c.slug}`} className={c.slug === slug ? 'active' : undefined}>{c.name}</a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {categories.length > 1 ? (
            <div className="shop-filter">
              <h3>{t('Category')}</h3>
              {[['', t('All categories')] as const, ...categories].map(([value, name]) => (
                <label key={value} className="sort">
                  <input type="radio" name="category" checked={category === value} onChange={() => setCategory(value)} />
                  {name}
                </label>
              ))}
            </div>
          ) : null}
          {tags.length > 0 ? (
            <div className="shop-filter">
              <h3>{t('Tags')}</h3>
              <div className="chips" role="group" aria-label={t('Filter by tag')}>
                <button type="button" className={tag === '' ? 'chip active' : 'chip'} onClick={() => setTag('')}>
                  {t('All')}
                </button>
                {tags.map((x) => (
                  <button type="button" key={x} className={tag === x ? 'chip active' : 'chip'} onClick={() => setTag(x)}>
                    {x}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <div className="shop-filter">
            <h3>{t('Price')}</h3>
            <div className="shop-price">
              <input type="number" min={0} inputMode="numeric" value={minP} onChange={(e) => setMinP(e.target.value)} placeholder={t('From')} aria-label={t('Lowest price')} />
              <span>–</span>
              <input type="number" min={0} inputMode="numeric" value={maxP} onChange={(e) => setMaxP(e.target.value)} placeholder={t('To')} aria-label={t('Highest price')} />
            </div>
          </div>
          <div className="shop-filter">
            <label className="sort">
              <input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} />
              {t('In stock only')}
            </label>
          </div>
        </aside>
        {filtersOpen ? <div className="shop-filters-backdrop" onClick={() => setFiltersOpen(false)} /> : null}
        <div>
          <div className="toolbar">
            <button type="button" className="secondary shop-filters-toggle" onClick={() => setFiltersOpen(true)}>
              {t('Filters')}
            </button>
            <p className="muted">{productsLoading && products.length === 0 ? t('Loading...') : t(shown.length === 1 ? '{count} product' : '{count} products', { count: shown.length })}</p>
            <label className="sort">
              {t('Sort by')}
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="newest">{t('Newest')}</option>
                <option value="name-asc">{t('Alphabetically, A–Z')}</option>
                <option value="name-desc">{t('Alphabetically, Z–A')}</option>
                <option value="price-asc">{t('Price, low to high')}</option>
                <option value="price-desc">{t('Price, high to low')}</option>
              </select>
            </label>
          </div>
          <div className="grid">
            {shown.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          {shown.length === 0 && !productsLoading ? <p className="muted">{t('No products match.')}</p> : null}
        </div>
      </div>
    </section>
  )
  // a published "collection" page = the store's own collection template
  return <BuilderPage slug="collection" current={{ collection: collection ?? undefined }} main={view(false)} fallback={view(true)} />
}
