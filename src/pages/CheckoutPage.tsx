import { useState } from 'react'
import type { FormEvent } from 'react'
import { apiRequest, useMutation, useQuery } from '../lib/api'
import { useShop } from '../lib/shop'
import type { Order, PaymentMethod } from '../lib/types'
import { DiscountBox } from '../components/CartDrawer'
import { t } from '../lib/i18n'

type Place = { id: number; name: string }

export function CheckoutPage() {
  const { store, cart, discount, money, setLastOrder, refetchProducts, account } = useShop()
  const me = account.session?.customer
  // signed in: prefill, and keep the email fixed so the order lands in the account's history
  const [form, setForm] = useState({ guestName: me?.name ?? '', guestEmail: me?.email ?? '', shippingPhone: '', shippingAddress: '', provinceId: '', wardId: '', paymentMethod: 'COD' as PaymentMethod })
  const [error, setError] = useState('')
  const base = `/stores/${store.slug}/shipping`
  const items = cart.lines.map((l) => ({ variantId: l.variant.id, quantity: l.quantity }))

  // Store connected to GHN: province + ward from GHN's lists, fee quoted by address. Otherwise a flat fee.
  const shipping = useQuery<{ provider: 'GHN' | 'FLAT'; flatFee: string }>(['shipping', store.slug], () => apiRequest(base), {
    initialData: { provider: 'FLAT', flatFee: store.shippingFee ?? '0' },
  })
  const ghn = shipping.data.provider === 'GHN'
  const provinces = useQuery<Place[]>(['provinces', store.slug, ghn], () => apiRequest(`${base}/provinces`), { enabled: ghn, initialData: [] })
  const wards = useQuery<Place[]>(['wards', store.slug, form.provinceId], () => apiRequest(`${base}/wards?provinceId=${form.provinceId}`), {
    enabled: ghn && Boolean(form.provinceId),
    initialData: [],
  })
  const quote = useQuery<{ fee: number; key: string } | null>(
    ['quote', store.slug, form.wardId, JSON.stringify(items)],
    () =>
      apiRequest<{ fee: number }>(`${base}/quote`, {
        method: 'POST',
        body: JSON.stringify({ provinceId: Number(form.provinceId), wardId: Number(form.wardId), shippingAddress: form.shippingAddress, items }),
      }).then((q) => ({ ...q, key: form.wardId + JSON.stringify(items) })),
    { enabled: ghn && Boolean(form.wardId) && items.length > 0, initialData: null },
  )
  // a quote only counts for the ward and cart it was asked for
  const ghnFee = quote.data && quote.data.key === form.wardId + JSON.stringify(items) ? quote.data.fee : null
  const shippingFee = ghn ? (ghnFee ?? 0) : Number(shipping.data.flatFee)
  const feeLabel = ghn && ghnFee === null ? (form.wardId ? (quote.error || t('Calculating...')) : t('Choose your ward')) : shippingFee > 0 ? money(shippingFee) : t('Free')
  const [placed, setPlaced] = useState<Order | null>(null)

  const methods = useQuery<Record<PaymentMethod, boolean>>(
    ['payment-methods', store.slug],
    () => apiRequest(`/stores/${store.slug}/payment-methods`),
    { initialData: { COD: false, VNPAY: false } },
  )
  const enabled = (['COD', 'VNPAY'] as const).filter((m) => methods.data[m])
  const method = enabled.includes(form.paymentMethod) ? form.paymentMethod : enabled[0]

  const place = useMutation<typeof form, Order>(
    (input) =>
      apiRequest(`/stores/${store.slug}/orders`, {
        method: 'POST',
        // signed in: the order joins the account, and a B2B account gets its wholesale price
        headers: account.session ? { Authorization: `Bearer ${account.session.token}` } : {},
        body: JSON.stringify({
          guestName: input.guestName,
          guestEmail: input.guestEmail,
          shippingPhone: input.shippingPhone,
          shippingAddress: input.shippingAddress,
          ...(ghn ? { provinceId: Number(input.provinceId), wardId: Number(input.wardId) } : {}),
          paymentMethod: method,
          discountCode: discount.code || undefined,
          returnUrl: `${location.origin}/`,
          items,
        }),
      }),
    {
      onSuccess: (order, input) => {
        setLastOrder({ slug: store.slug, id: order.id, email: input.guestEmail })
        cart.clear()
        discount.clear()
        if (order.paymentUrl) {
          location.href = order.paymentUrl
          return
        }
        refetchProducts() // stock changed
        setPlaced(order)
      },
      onError: (message) => {
        setError(message)
        if (message === t('Your session expired. Sign in again.')) account.signOut() // stale token: retry as a guest
      },
    },
  )

  if (placed) {
    return (
      <section className="section narrow">
        <h1>{t('Thank you!')}</h1>
        <p>{t('Order #{id} was placed. We will send updates to {email}.', { id: placed.id.slice(-6), email: form.guestEmail })}</p>
        <div className="summary">
          {placed.items.map((i) => (
            <p className="total-line" key={i.id}>
              <span>
                {i.productNameSnapshot} {i.variantLabelSnapshot !== 'Default' ? `(${i.variantLabelSnapshot})` : ''} × {i.quantity}
              </span>
              <span>{money(Number(i.unitPrice) * i.quantity)}</span>
            </p>
          ))}
          <p className="total-line">
            <span>{t('Subtotal')}</span>
            <span>{money(placed.subtotal)}</span>
          </p>
          {Number(placed.discountAmount) > 0 ? (
            <p className="total-line">
              <span>{t('Discount')} {placed.discountCode}</span>
              <span>-{money(placed.discountAmount)}</span>
            </p>
          ) : null}
          <p className="total-line">
            <span>{t('Shipping')}</span>
            <span>{Number(placed.shippingFee) > 0 ? money(placed.shippingFee) : t('Free')}</span>
          </p>
          <p className="total-line grand">
            <span>{t('Total')}</span>
            <span>{money(placed.total)}</span>
          </p>
          <p className="muted">
            {t('Payment')}: {placed.payments[0] ? `${t(`${placed.payments[0].method}|method`)} ${t(`${placed.payments[0].status}|payment`)}` : ''}
          </p>
          <p className="muted">{t('Ship to')}: {placed.shippingAddress}</p>
        </div>
        <a className="btn" href="#/collections/all">
          {t('Continue shopping')}
        </a>
      </section>
    )
  }

  if (cart.lines.length === 0) {
    return (
      <section className="section narrow">
        <h1>{t('Your cart is empty')}</h1>
        <a className="btn" href="#/collections/all">
          {t('Continue shopping')}
        </a>
      </section>
    )
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    place.mutate(form).catch(() => undefined)
  }

  return (
    <section className="section checkout">
      <form onSubmit={submit} className="checkout-form">
        <h1>{t('Checkout')}</h1>
        <h2>{t('Contact')}</h2>
        <label>
          {t('Full name')}
          <input required value={form.guestName} onChange={(e) => setForm({ ...form, guestName: e.target.value })} autoComplete="name" />
        </label>
        <label>
          Email
          <input required type="email" value={form.guestEmail} readOnly={Boolean(me)} onChange={(e) => setForm({ ...form, guestEmail: e.target.value })} autoComplete="email" />
        </label>
        <h2>{t('Delivery')}</h2>
        <label>
          {t('Phone')}
          <input required type="tel" value={form.shippingPhone} onChange={(e) => setForm({ ...form, shippingPhone: e.target.value })} autoComplete="tel" />
        </label>
        {ghn ? (
          <>
            <label>
              {t('Province / city')}
              <select required value={form.provinceId} onChange={(e) => setForm({ ...form, provinceId: e.target.value, wardId: '' })}>
                <option value="">{provinces.isLoading ? t('Loading...') : t('Choose...')}</option>
                {provinces.data.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Ward / commune')}
              <select required disabled={!form.provinceId} value={form.wardId} onChange={(e) => setForm({ ...form, wardId: e.target.value })}>
                <option value="">{wards.isLoading ? t('Loading...') : t('Choose...')}</option>
                {wards.data.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Address')}
              <input
                required
                placeholder={t('House number, street')}
                value={form.shippingAddress}
                onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
                autoComplete="address-line1"
              />
            </label>
            {provinces.error ? <p className="error">{provinces.error}</p> : null}
          </>
        ) : (
          <label>
            {t('Address')}
            <textarea
              required
              rows={2}
              placeholder={t('House number, street, ward, province')}
              value={form.shippingAddress}
              onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
              autoComplete="street-address"
            />
          </label>
        )}
        <fieldset>
          <legend>{t('Payment')}</legend>
          {enabled.map((m) => (
            <label className="radio" key={m}>
              <input type="radio" name="paymentMethod" checked={method === m} onChange={() => setForm({ ...form, paymentMethod: m })} />
              {m === 'COD' ? t('Cash on delivery') : 'VNPAY'}
            </label>
          ))}
          {enabled.length === 0 ? <p className="muted">{t('This store has no payment method enabled.')}</p> : null}
        </fieldset>
        {error ? <p className="error" role="alert">{error}</p> : null}
        <button type="submit" className="btn wide" disabled={place.isPending || !method || (ghn && ghnFee === null)}>
          {place.isPending ? t('Placing order...') : t('Place order')}
        </button>
      </form>
      <aside className="summary">
        <h2>{t('Order summary')}</h2>
        {cart.lines.map(({ variant, product, quantity, label }) => (
          <p className="total-line" key={variant.id}>
            <span>
              {product.name} {label ? `(${label})` : ''} × {quantity}
            </span>
            <span>{money(Number(variant.price) * quantity)}</span>
          </p>
        ))}
        <DiscountBox />
        <p className="total-line">
          <span>{t('Subtotal')}</span>
          <span>{money(cart.subtotal)}</span>
        </p>
        {discount.code ? (
          <p className="total-line">
            <span>{t('Discount')} {discount.code}</span>
            <span>-{money(discount.amount)}</span>
          </p>
        ) : null}
        <p className="total-line">
          <span>{t('Shipping')}{ghn ? ' (GHN)' : ''}</span>
          <span>{feeLabel}</span>
        </p>
        <p className="total-line grand">
          <span>{t('Total')}</span>
          <span>{money(cart.subtotal - discount.amount + shippingFee)}</span>
        </p>
      </aside>
    </section>
  )
}
