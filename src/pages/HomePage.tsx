import { useState } from 'react'
import { useQuery, apiRequest } from '../lib/api'
import { useShop } from '../lib/shop'
import type { Order } from '../lib/types'
import { Placeholder, ProductCard } from '../components/ProductCard'
import { t } from '../lib/i18n'

// Shows the status the backend recorded (VNPAY: set by IPN). The ?vnp_* params
// VNPAY appends on redirect are never trusted as proof of payment.
export function LastOrder() {
  const { store, lastOrder, money } = useShop()
  const [paying, setPaying] = useState(false)
  const tracked = lastOrder?.slug === store.slug ? lastOrder : null
  const query = useQuery<Order | null>(
    ['last-order', tracked?.id],
    () => apiRequest(`/stores/${store.slug}/orders/${tracked?.id}?email=${encodeURIComponent(tracked?.email ?? '')}`),
    { enabled: Boolean(tracked), initialData: null },
  )
  const order = query.data
  if (!order) return null
  const returned = new URLSearchParams(location.search).has('vnp_ResponseCode')
  // several attempts can exist (retries): show the paid one, else the latest
  const payment = order.payments.find((p) => p.status === 'SUCCEEDED') ?? order.payments[order.payments.length - 1]
  const canRetry = order.status === 'PENDING' && order.payments.some((p) => p.method === 'VNPAY') && !order.payments.some((p) => p.status === 'SUCCEEDED')
  return (
    <section className="section last-order">
      <h2>{t('Your last order #{id}', { id: order.id.slice(-6) })}</h2>
      <p>
        {t('Total')} {money(order.total)} · {t('Order')} {t(`${order.status}|order`)} · {t('Payment')} {payment ? t(`${payment.method}|method`) : ''} {payment ? t(`${payment.status}|payment`) : ''}{' '}
        <button type="button" className="link" onClick={() => query.refetch()}>
          {t('Refresh')}
        </button>
      </p>
      {order.trackingCode ? (
        <p>
          {t('Shipped with {carrier}, tracking code', { carrier: order.carrier ?? '' })} <strong>{order.trackingCode}</strong>
          {order.shippingStatus ? ` · ${t(`${order.shippingStatus}|ship`).replace(/_/g, ' ')}` : ''}
        </p>
      ) : null}
      {returned && payment?.status === 'PENDING' ? <p className="muted">{t('Waiting for VNPAY to confirm the payment...')}</p> : null}
      {canRetry ? (
        <p>
          <button
            type="button"
            className="btn"
            disabled={paying}
            onClick={() => {
              setPaying(true)
              apiRequest<{ paymentUrl: string }>(`/stores/${store.slug}/orders/${order.id}/pay`, {
                method: 'POST',
                body: JSON.stringify({ email: tracked?.email, returnUrl: `${location.origin}/` }),
              }).then(
                (r) => void (location.href = r.paymentUrl),
                (e) => {
                  setPaying(false)
                  alert(e instanceof Error ? e.message : t('Could not start payment'))
                },
              )
            }}
          >
            {t('Pay again with VNPAY')}
          </button>
        </p>
      ) : null}
    </section>
  )
}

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
