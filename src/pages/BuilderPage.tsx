import { useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { apiRequest, useQuery } from '../lib/api'
import { useShop } from '../lib/shop'
import type { Product, PublishedPage } from '../lib/types'
import { ProductCard } from '../components/ProductCard'
import { createSections, LAYOUT_SLUGS, pageLook, pageMeta, renderPage } from '../builder/sections'
import type { CustomField, MetaobjectType, SectionContext } from '../builder/sections'
import { t } from '../lib/i18n'

// Renders the published page-builder version of `slug`; shows `fallback` when the
// store hasn't published that page (404) so old stores keep their default home page.
// Templates ("product" / "collection"): `current` is what is being viewed, `main` the built-in view
// that the ProductMain / CollectionMain block places.
type Current = SectionContext['current']
export function BuilderPage({ slug, fallback, current, main, loadingView }: { slug: string; fallback: ReactNode; current?: Current; main?: ReactNode; loadingView?: ReactNode }) {
  const { store, products, productsLoading, collections, money, home, apps, look, setLook } = useShop()
  const isHome = slug === 'home'
  const query = useQuery<PublishedPage | null>(
    ['site-page', store.slug, slug],
    () => apiRequest(`/stores/${store.slug}/site/${slug}`),
    { initialData: null, enabled: !isHome },
  )
  // custom data for the Product metafields / Metaobjects blocks
  const metafields = useQuery<CustomField[]>(['metafields', store.slug], () => apiRequest(`/stores/${store.slug}/metafields`), { initialData: [] })
  const collectionMetafields = useQuery<CustomField[]>(['metafields', store.slug, 'COLLECTION'], () => apiRequest(`/stores/${store.slug}/metafields?owner=COLLECTION`), { initialData: [] })
  // saved blocks shown by Synced blocks
  const shared = useQuery<SectionContext['savedBlocks']>(['shared-blocks', store.slug], () => apiRequest(`/stores/${store.slug}/shared-blocks`), { initialData: [] })
  const metaobjects = useQuery<MetaobjectType[]>(['metaobjects', store.slug], () => apiRequest(`/stores/${store.slug}/metaobjects`), { initialData: [] })
  const page = isHome ? home.page : query.data
  const loading = isHome ? home.loading : query.isLoading
  const sections = useMemo(
    () =>
      createSections({
        products,
        collections,
        money,
        renderProduct: (p) => <ProductCard product={p as Product} />,
        apps,
        shop: store.slug,
        store: { name: store.name, logoUrl: store.theme?.logoUrl },
        t,
        metafields: metafields.data,
        collectionMetafields: collectionMetafields.data,
        metaobjects: metaobjects.data,
        savedBlocks: shared.data,
        current,
        renderMain: main === undefined ? undefined : () => main,
      }),
    [products, collections, money, apps, store.slug, store.name, store.theme?.logoUrl, metafields.data, collectionMetafields.data, metaobjects.data, shared.data, current, main],
  )

  // page SEO fields -> <title>, description and Open Graph tags (templates: the product/collection page sets its own)
  useEffect(() => {
    if (current || slug === LAYOUT_SLUGS.header || slug === LAYOUT_SLUGS.footer) return
    if (!page) {
      if (isHome) document.title = store.name // default home page (nothing published)
      return
    }
    const meta = pageMeta(page.data, isHome ? store.name : `${page.title} – ${store.name}`)
    document.title = meta.title
    setMeta('name', 'description', meta.description)
    setMeta('property', 'og:title', meta.title)
    setMeta('property', 'og:description', meta.description)
    setMeta('property', 'og:image', meta.image)
    setMeta('property', 'og:type', 'website')
    setMeta('name', 'twitter:card', meta.image ? 'summary_large_image' : 'summary')
  }, [page, current, slug, isHome, store.name])

  // a content page shares its look with the header/footer pages (cleared when it unmounts)
  const isLayout = slug === LAYOUT_SLUGS.header || slug === LAYOUT_SLUGS.footer
  const ownLook = useMemo(() => (isLayout ? undefined : pageLook(page?.data)), [isLayout, page])
  useEffect(() => {
    if (isLayout) return
    setLook(ownLook)
    return () => setLook(undefined)
  }, [isLayout, ownLook, setLook])

  // wait for products too, or grids flash "No products in this collection yet"
  if ((loading && !page) || (productsLoading && !products.length)) return <>{loadingView === undefined ? <p className="muted center">{t('Loading...')}</p> : loadingView}</>
  if (!page) return <>{fallback}</>
  return <>{renderPage(page.data, sections, isLayout ? look : undefined)}</>
}

// ponytail: tags are set in the browser, so Google (renders JS) sees them but Facebook/Zalo link previews don't;
// those need the server to write the tags into index.html per URL.
function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!content) return el?.remove()
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.append(el)
  }
  el.content = content
}
