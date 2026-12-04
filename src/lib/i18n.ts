import { vi } from './vi'

export type Lang = 'vi' | 'en'

// The store picks its storefront language (Theme settings, Store.theme.language, default Vietnamese).
// App sets it as soon as the store loads, before rendering the shop, so plain t() calls need no context.
let lang: Lang = navigator.language.toLowerCase().startsWith('vi') ? 'vi' : 'en'
export const getLang = () => lang
export const locale = () => (lang === 'vi' ? 'vi-VN' : 'en-US')
export function setLang(next: Lang) {
  lang = next
  document.documentElement.lang = next
}

// English text is the key; missing translation -> English. 'Word|ctx' separates same-word meanings.
export function t(text: string, vars?: Record<string, string | number>) {
  let out = (lang === 'vi' && vi[text]) || text.split('|')[0]
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v))
  return out
}
