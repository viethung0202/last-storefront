import { useEffect, useState } from 'react'

export type Route =
  | { name: 'home' }
  | { name: 'collection'; slug: string }
  | { name: 'product'; id: string }
  | { name: 'page'; slug: string }
  | { name: 'search'; q: string }

// #/ , #/collections/:slug|all , #/products/:id , #/pages/:slug , #/search/:words
function parse(): Route {
  const search = location.hash.match(/^#\/search\/(.*)$/)
  if (search) {
    try { return { name: 'search', q: decodeURIComponent(search[1]) } } catch { return { name: 'search', q: search[1] } }
  }
  const [a, b] = location.hash.replace(/^#\/?/, '').split('/')
  if (a === 'collections') return { name: 'collection', slug: b || 'all' }
  if (a === 'products' && b) return { name: 'product', id: b }
  if (a === 'pages' && b) return { name: 'page', slug: b }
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
