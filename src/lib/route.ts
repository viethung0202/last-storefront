import { useEffect, useState } from 'react'

export type Route =
  | { name: 'home' }
  | { name: 'collection'; slug: string }
  | { name: 'product'; id: string }
  | { name: 'checkout' }
  | { name: 'cart' }
  | { name: 'page'; slug: string }
  | { name: 'account'; action?: 'reset' | 'verify' | 'google'; token?: string }

// #/ , #/collections/:slug|all , #/products/:id , #/checkout , #/cart (opens the drawer), #/pages/:slug , #/account
// #/account/reset/:token and #/account/verify/:token come from the links in account emails,
// #/account/google/:code from the Google sign-in callback
function parse(): Route {
  const [a, b, c] = location.hash.replace(/^#\/?/, '').split('/')
  if (a === 'collections') return { name: 'collection', slug: b || 'all' }
  if (a === 'products' && b) return { name: 'product', id: b }
  if (a === 'checkout') return { name: 'checkout' }
  if (a === 'cart') return { name: 'cart' }
  if (a === 'pages' && b) return { name: 'page', slug: b }
  if (a === 'account') return (b === 'reset' || b === 'verify' || b === 'google') && c ? { name: 'account', action: b, token: c } : { name: 'account' }
  return { name: 'home' }
}

export function useRoute() {
  const [route, setRoute] = useState<Route>(parse)
  useEffect(() => {
    const onHash = () => {
      setRoute(parse())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return route
}
