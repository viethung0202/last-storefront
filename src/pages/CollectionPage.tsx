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
    .sort(COMPARE[sort])

  const view = (specs: boolean) => (
    <section className="section">
      <h1>{q ? t('Results for "{q}"', { q }) : (collection?.name ?? t('Catalog'))}</h1>
      {specs && collection ? <Specs owner="COLLECTION" values={collection.metafields} /> : null}
      <div className="toolbar">
        {tags.length > 0 ? (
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
        ) : (
          <span />
        )}
        <div className="filters">
          {categories.length > 1 ? (
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t('Filter by category')}>
              <option value="">{t('All categories')}</option>
              {categories.map(([slug, name]) => (
                <option key={slug} value={slug}>
                  {name}
                </option>
              ))}
            </select>
          ) : null}
          <label className="sort">
            <input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} />
            {t('In stock only')}
          </label>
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
      </div>
      <p className="muted">{productsLoading && products.length === 0 ? t('Loading...') : t(shown.length === 1 ? '{count} product' : '{count} products', { count: shown.length })}</p>
      <div className="grid">
        {shown.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
      {shown.length === 0 && !productsLoading ? <p className="muted">{t('No products match.')}</p> : null}
    </section>
  )
  // a published "collection" page = the store's own collection template
  return <BuilderPage slug="collection" current={{ collection: collection ?? undefined }} main={view(false)} fallback={view(true)} />
}
