import { apiRequest, useQuery } from '../lib/api'
import { useShop } from '../lib/shop'
import { locale, t } from '../lib/i18n'
import { entryTitle } from '../builder/sections'
import type { CustomField, MetaobjectType } from '../builder/sections'

// filled metafields of a product or collection, labelled by the store's definitions (admin Settings → Custom data)
export function Specs({ owner, values = {} }: { owner: 'PRODUCT' | 'COLLECTION'; values?: Record<string, unknown> }) {
  const { store } = useShop()
  const fields = useQuery<CustomField[]>(['metafields', store.slug, owner], () => apiRequest(`/stores/${store.slug}/metafields?owner=${owner}`), { initialData: [] })
  const rows = fields.data.filter((f) => values[f.key] !== undefined && values[f.key] !== '')
  const refs = rows.some((f) => f.type === 'METAOBJECT')
  const metaobjects = useQuery<MetaobjectType[]>(['metaobjects', store.slug, refs], () => apiRequest(`/stores/${store.slug}/metaobjects`), { initialData: [], enabled: refs })
  if (rows.length === 0) return null
  const show = (f: CustomField, v: unknown) =>
    f.type === 'METAOBJECT' ? entryTitle(metaobjects.data.find((m) => m.type === f.refType), v)
    : f.type === 'IMAGE' ? (/^https?:\/\//i.test(String(v)) ? <img className="spec-image" src={String(v)} alt={f.name} /> : null)
    : f.type === 'BOOLEAN' ? (v ? t('Yes') : t('No'))
    : f.type === 'DATE' ? new Date(`${v}T00:00:00`).toLocaleDateString(locale())
    : String(v)
  return (
    <dl className="product-specs">
      {rows.map((f) => (
        <div key={f.key}>
          <dt>{f.name}</dt>
          <dd>{show(f, values[f.key])}</dd>
        </div>
      ))}
    </dl>
  )
}
