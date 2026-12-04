import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { apiRequest, useQuery } from '../lib/api'
import { useShop } from '../lib/shop'
import type { Product, PublishedPage } from '../lib/types'
import { ProductCard } from '../components/ProductCard'
import { createSections, renderPage } from '../builder/sections'
import type { CustomField, MetaobjectType, SectionContext } from '../builder/sections'
import { t } from '../lib/i18n'

// Renders the published page-builder version of `slug`; shows `fallback` when the
// store hasn't published that page (404) so old stores keep their default home page.
// Templates ("product" / "collection"): `current` is what is being viewed, `main` the built-in view
// that the ProductMain / CollectionMain block places.
type Current = SectionContext['current']
export function BuilderPage({ slug, fallback, current, main }: { slug: string; fallback: ReactNode; current?: Current; main?: ReactNode }) {
  const { store, products, productsLoading, collections, money, home, apps } = useShop()
  const isHome = slug === 'home'
  const query = useQuery<PublishedPage | null>(
    ['site-page', store.slug, slug],
    () => apiRequest(`/stores/${store.slug}/site/${slug}`),
    { initialData: null, enabled: !isHome },
  )
  // custom data for the Product metafields / Metaobjects blocks
  const metafields = useQuery<CustomField[]>(['metafields', store.slug], () => apiRequest(`/stores/${store.slug}/metafields`), { initialData: [] })
  const collectionMetafields = useQuery<CustomField[]>(['metafields', store.slug, 'COLLECTION'], () => apiRequest(`/stores/${store.slug}/metafields?owner=COLLECTION`), { initialData: [] })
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
        t,
        metafields: metafields.data,
        collectionMetafields: collectionMetafields.data,
        metaobjects: metaobjects.data,
        current,
        renderMain: main === undefined ? undefined : () => main,
      }),
    [products, collections, money, apps, store.slug, metafields.data, collectionMetafields.data, metaobjects.data, current, main],
  )

  // wait for products too, or grids flash "No products in this collection yet"
  if ((loading && !page) || (productsLoading && !products.length)) return <p className="muted center">{t('Loading...')}</p>
  if (!page) return <>{fallback}</>
  return <>{renderPage(page.data, sections)}</>
}
