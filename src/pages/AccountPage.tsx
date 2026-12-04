import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { API_URL, apiRequest, useQuery } from '../lib/api'
import { useShop } from '../lib/shop'
import type { AccountSession } from '../lib/shop'
import { locale, t } from '../lib/i18n'

type AccountOrder = {
  id: string
  createdAt: string
  status: string
  total: string
  items: Array<{ productNameSnapshot: string; variantLabelSnapshot: string; quantity: number }>
}

// #/account: sign in / create account, then the shopper's orders (Shopify-style customer account)
export function AccountPage({ action, token }: { action?: 'reset' | 'verify' | 'google'; token?: string }) {
  const { account } = useShop()
  if (action === 'reset' && token) return <ResetPassword token={token} />
  if (action === 'verify' && token) return <VerifyEmail token={token} />
  if (action === 'google' && token) return <GoogleReturn code={token} />
  return account.session ? <Orders /> : <SignIn />
}

// from the password reset email: choose a new password, then you're signed in
function ResetPassword({ token }: { token: string }) {
  const { store, account } = useShop()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      account.signIn(await apiRequest<AccountSession>(`/stores/${store.slug}/account/reset`, { method: 'POST', body: JSON.stringify({ token, password }) }))
      location.hash = '#/account'
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Something went wrong'))
      setBusy(false)
    }
  }
  return (
    <section className="account-auth">
      <h1>{t('Choose a new password')}</h1>
      <form className="checkout-form" onSubmit={submit}>
        <label>
          {t('New password')}
          <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button type="submit" className="btn" disabled={busy}>
          {busy ? t('Please wait...') : t('Save password')}
        </button>
      </form>
    </section>
  )
}

// back from Google (google.controller.ts): trade the short-lived code for a session
function GoogleReturn({ code }: { code: string }) {
  const { store, account } = useShop()
  const [error, setError] = useState(code === 'error' ? t('Google sign-in failed. Try again.') : '')
  useEffect(() => {
    if (code === 'error') return
    apiRequest<AccountSession>(`/stores/${store.slug}/account/google/exchange`, { method: 'POST', body: JSON.stringify({ code }) }).then(
      (session) => {
        account.signIn(session)
        location.replace('#/account') // drop the code from the address bar and history
      },
      (e: Error) => setError(e.message),
    )
  }, [store.slug, code])
  return (
    <section className="account-auth">
      <h1>{t('Sign in with Google')}</h1>
      {error ? <p className="error">{error}</p> : <p className="muted">{t('Please wait...')}</p>}
      <a className="btn secondary" href="#/account">
        {t('Back to sign in')}
      </a>
    </section>
  )
}

// from the verification email
function VerifyEmail({ token }: { token: string }) {
  const { store } = useShop()
  const [state, setState] = useState<'busy' | 'done' | string>('busy')
  useEffect(() => {
    apiRequest(`/stores/${store.slug}/account/verify`, {
      method: 'POST',
      body: JSON.stringify({ token }),
    }).then(
      () => setState('done'),
      (e: Error) => setState(e.message),
    )
  }, [store.slug, token])
  return (
    <section className="account-auth">
      <h1>{t('Confirm your email')}</h1>
      {state === 'busy' ? <p className="muted">{t('Please wait...')}</p> : null}
      {state === 'done' ? <p>{t('Your email is confirmed. Orders you placed earlier with it now show in your account.')}</p> : null}
      {state !== 'busy' && state !== 'done' ? <p className="error">{state}</p> : null}
      <a className="btn" href="#/account">
        {t('Go to my account')}
      </a>
    </section>
  )
}

function SignIn() {
  const { store, account } = useShop()
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login')
  const [sent, setSent] = useState(false)
  const google = useQuery<{ enabled: boolean }>(['google', store.slug], () => apiRequest(`/stores/${store.slug}/account/google/enabled`), {
    initialData: { enabled: false },
  })
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'forgot') {
        await apiRequest(`/stores/${store.slug}/account/forgot`, {
          method: 'POST',
          body: JSON.stringify({ email: form.email }),
        })
        setSent(true)
        return
      }
      const body = mode === 'login' ? { email: form.email, password: form.password } : form
      account.signIn(await apiRequest<AccountSession>(`/stores/${store.slug}/account/${mode}`, { method: 'POST', body: JSON.stringify(body) }))
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Something went wrong'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="account-auth">
      <h1>{mode === 'login' ? t('Sign in') : mode === 'forgot' ? t('Reset your password') : t('Create account')}</h1>
      <p className="muted">
        {mode === 'login'
          ? t('See your orders and check out faster.')
          : mode === 'forgot'
            ? t('Enter your email and we will send you a link to choose a new password.')
            : t('Your account at {store}. Orders you place from now on show up here.', { store: store.name })}
      </p>
      {google.data.enabled && mode !== 'forgot' ? (
        <>
          <a className="btn secondary wide google-btn" href={`${API_URL}/stores/${store.slug}/account/google/start`}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.7 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
              <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.2-13.5-10l-7.8 6C6.6 42.6 14.6 48 24 48z" />
            </svg>
            {t('Continue with Google')}
          </a>
          <p className="divider">{t('or')}</p>
        </>
      ) : null}
      {sent ? <p className="notice">{t('If this email has an account here, a reset link is on its way. Check your inbox.')}</p> : null}
      <form className="checkout-form" onSubmit={submit}>
        {mode === 'register' ? (
          <label>
            {t('Name')}
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
          </label>
        ) : null}
        <label>
          Email
          <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
        </label>
        {mode === 'forgot' ? null : (
          <label>
            {t('Password')}
            <input
              required
              type="password"
              minLength={mode === 'register' ? 8 : undefined}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </label>
        )}
        {error ? <p className="error">{error}</p> : null}
        <button type="submit" className="btn" disabled={busy}>
          {busy ? t('Please wait...') : mode === 'login' ? t('Sign in') : mode === 'forgot' ? t('Send reset link') : t('Create account')}
        </button>
      </form>
      <p className="center">
        {mode === 'login' ? t('New here?') : t('Already have an account?')}{' '}
        <button type="button" className="link" onClick={() => (setMode(mode === 'login' ? 'register' : 'login'), setError(''), setSent(false))}>
          {mode === 'login' ? t('Create an account') : t('Sign in')}
        </button>
      </p>
      {mode === 'login' ? (
        <p className="center">
          <button type="button" className="link" onClick={() => (setMode('forgot'), setError(''))}>
            {t('Forgot your password?')}
          </button>
        </p>
      ) : null}
    </section>
  )
}

function Orders() {
  const { store, account, money } = useShop()
  const session = account.session!
  const [resent, setResent] = useState('')
  const query = useQuery<{
    orders: AccountOrder[]
    customer: AccountSession['customer']
  } | null>(
    ['account', store.slug, session.token],
    () =>
      apiRequest<{
        orders: AccountOrder[]
        customer: AccountSession['customer']
      }>(`/stores/${store.slug}/account`, {
        headers: { Authorization: `Bearer ${session.token}` },
      }).catch((e) => {
        // expired or foreign token: drop it and show the sign-in form again
        if (e.message === t('Sign in first') || /token/i.test(String(e.message))) account.signOut()
        throw e
      }),
    { initialData: null },
  )
  const orders = query.data?.orders

  return (
    <section className="account">
      <div className="account-head">
        <div>
          <h1>{t('Hi, {name}', { name: session.customer.name })}</h1>
          <p className="muted">{session.customer.email}</p>
          {session.customer.b2bDiscount ? (
            <p className="account-b2b">
              {t('Wholesale account')}
              {session.customer.companyName ? ` · ${session.customer.companyName}` : ''}:{' '}
              {t('{percent}% off every product', {
                percent: Number(session.customer.b2bDiscount),
              })}
            </p>
          ) : null}
        </div>
        <button type="button" className="btn secondary" onClick={account.signOut}>
          {t('Sign out')}
        </button>
      </div>
      {query.data && !query.data.customer.emailVerified ? (
        <p className="notice">
          {t('Confirm your email to also see orders you placed with it before creating this account.')}{' '}
          {resent ? (
            resent
          ) : (
            <button
              type="button"
              className="link"
              onClick={() =>
                apiRequest(`/stores/${store.slug}/account/verify/resend`, {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${session.token}` },
                }).then(
                  () => setResent(t('Confirmation email sent.')),
                  (e: Error) => setResent(e.message),
                )
              }
            >
              {t('Resend confirmation email')}
            </button>
          )}
        </p>
      ) : null}
      <h2>{t('Your orders')}</h2>
      {query.error ? <p className="error">{query.error}</p> : null}
      {!orders ? <p className="muted">{t('Loading...')}</p> : null}
      {orders?.length === 0 ? (
        <p className="muted">
          {t('No orders yet.')} <a href="#/collections/all">{t('Start shopping')}</a>
        </p>
      ) : null}
      <div className="account-orders">
        {orders?.map((order) => (
          <div className="account-order" key={order.id}>
            <div>
              <strong>{t('Order #{id}', { id: order.id.slice(-6) })}</strong>
              <span className="muted"> · {new Date(order.createdAt).toLocaleDateString(locale())}</span>
              <p className="muted">
                {order.items.map((i) => `${i.productNameSnapshot}${i.variantLabelSnapshot ? ` (${i.variantLabelSnapshot})` : ''} × ${i.quantity}`).join(', ')}
              </p>
            </div>
            <div className="account-order-side">
              <strong>{money(order.total)}</strong>
              <span className="status-pill">{t(`${order.status}|order`)}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
