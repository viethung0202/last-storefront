import { useShop } from '../lib/shop'
import { Placeholder, ProductCard } from '../components/ProductCard'
import { t } from '../lib/i18n'

export function HomePage() {
  const { store, products, collections } = useShop()
  return (
    <>
      <section className="hero">
        <div>
          <h1>{store.name}</h1>
          <p>{t('Discover our latest products.')}</p>
          <a className="btn" href="#/collections/all">
            {t('Shop all')}
          </a>
        </div>
      </section>
      {collections.length > 0 ? (
        <section className="section">
          <h2>{t('Collections')}</h2>
          <div className="grid collections">
            {collections.map((c) => {
              const inCollection = products.filter((p) => p.collections.some((x) => x.collection.id === c.id))
              const image = inCollection.find((p) => p.images[0])?.images[0]
              return (
                <a className="card" key={c.id} href={`#/collections/${c.slug}`}>
                  <div className="card-media">{image ? <img src={image.url} alt="" loading="lazy" /> : <Placeholder name={c.name} />}</div>
                  <strong className="card-title">{c.name}</strong>
                  <small className="vendor">{t('{count} products', { count: inCollection.length })}</small>
                </a>
              )
            })}
          </div>
        </section>
      ) : null}
      <section className="section">
        <h2>{t('Featured products')}</h2>
        {products.length === 0 ? <p className="muted">{t('No products yet.')}</p> : null}
        <div className="grid">
          {products.slice(0, 8).map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
        {products.length > 8 ? (
          <p className="center">
            <a className="btn secondary" href="#/collections/all">
              {t('View all')}
            </a>
          </p>
        ) : null}
      </section>
    </>
  )
}
