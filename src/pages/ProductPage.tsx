import { useEffect, useState } from 'react'
import { useShop } from '../lib/shop'
import type { Product, Variant } from '../lib/types'
import { Placeholder } from '../components/ProductCard'
import { Specs } from '../components/Specs'
import { BuilderPage } from './BuilderPage'
import { t } from '../lib/i18n'
import { ModelViewer, modelSrc } from '../builder/sections'

const matches = (v: Variant, picked: Record<string, string>) => Object.entries(picked).every(([k, val]) => v.optionValues[k] === val)

export function ProductPage({ id }: { id: string }) {
  const { products, store, money } = useShop()
  const product = products.find((p) => p.id === id)

  useEffect(() => {
    if (!product) return
    document.title = product.seoTitle || `${product.name} – ${store.name}`
    const meta = document.querySelector('meta[name="description"]') ?? document.head.appendChild(Object.assign(document.createElement('meta'), { name: 'description' }))
    meta.setAttribute('content', product.seoDescription || product.description || `${product.name} – ${store.name}`)
  }, [product, store.name])

  if (!product) {
    return (
      <section className="section">
        <h1>{t('Product not found')}</h1>
        <a href="#/collections/all">{t('Back to catalog')}</a>
      </section>
    )
  }
  // key resets picked options/image when navigating between products
  const view = (specs: boolean) => <ProductView key={product.id} product={product} money={money} specs={specs} />
  // a published "product" page = the store's own product template; metafields go where its blocks put them
  return <BuilderPage slug="product" current={{ product }} main={view(false)} fallback={view(true)} />
}

function ProductView({ product, money, specs }: { product: Product; money: (a: string | number) => string; specs: boolean }) {
  const first = product.variants.find((v) => v.stock > 0) ?? product.variants[0]
  const [picked, setPicked] = useState<Record<string, string>>(first?.optionValues ?? {})
  const model = modelSrc(product.modelUrl)
  // -1 = the 3D model (shown first when the product has one)
  const [image, setImage] = useState(model ? -1 : 0)
  const variant = product.variants.find((v) => matches(v, picked))
  const hasStock = Boolean(variant && variant.stock > 0)
  const sale = variant?.compareAtPrice && Number(variant.compareAtPrice) > Number(variant.price)
  const img = product.images[image]

  return (
    <section className="section product">
      <div className="gallery">
        <div className="gallery-main">
          {image === -1 && model ? (
            <ModelViewer src={model} alt={product.name} interactive />
          ) : img ? (
            <img src={img.url} alt={img.alt || product.name} />
          ) : (
            <Placeholder name={product.name} />
          )}
        </div>
        {product.images.length > 1 || model ? (
          <div className="thumbs">
            {model ? (
              <button type="button" className={image === -1 ? 'thumb thumb-3d active' : 'thumb thumb-3d'} onClick={() => setImage(-1)} aria-label={t('Show 3D model')}>
                3D
              </button>
            ) : null}
            {product.images.map((i, n) => (
              <button type="button" key={i.id} className={n === image ? 'thumb active' : 'thumb'} onClick={() => setImage(n)} aria-label={t('Show image {n}', { n: n + 1 })}>
                <img src={i.url} alt="" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div className="product-info">
        {product.vendor ? <small className="vendor">{product.vendor}</small> : null}
        <h1>{product.name}</h1>
        <p className="price big">
          {variant ? money(variant.price) : '—'}
          {sale ? <s>{money(variant!.compareAtPrice!)}</s> : null}
          {sale ? <span className="badge sale">{t('Sale')}</span> : null}
        </p>
        {product.options.map((option) => (
          <fieldset className="option" key={option.id}>
            <legend>
              {option.name}: <strong>{picked[option.name]}</strong>
            </legend>
            {option.values.map(({ id, value }) => {
              const candidate = { ...picked, [option.name]: value }
              const available = product.variants.some((v) => matches(v, candidate) && v.stock > 0)
              return (
                <button
                  type="button"
                  key={id}
                  className={picked[option.name] === value ? 'pill active' : available ? 'pill' : 'pill unavailable'}
                  aria-pressed={picked[option.name] === value}
                  disabled={!available && picked[option.name] !== value}
                  onClick={() => setPicked(candidate)}
                >
                  {value}
                </button>
              )
            })}
          </fieldset>
        ))}
        <p className="muted">{!variant ? t('This combination is unavailable.') : hasStock ? t('{count} in stock', { count: variant.stock }) : t('Sold out')}</p>
        {product.description ? <div className="description">{product.description}</div> : null}
        {specs ? <Specs owner="PRODUCT" values={product.metafields} /> : null}
        {product.tags.length > 0 ? <p className="muted">{t('Tags')}: {product.tags.join(', ')}</p> : null}
      </div>
    </section>
  )
}
