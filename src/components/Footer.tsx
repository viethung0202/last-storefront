import type { CSSProperties } from 'react'
import { lookClass, styleClass } from '../builder/sections'
import { useShop } from '../lib/shop'
import { t } from '../lib/i18n'

// Header/footer colours: Theme settings palette, else the published home page's palette and font
export function useThemeLook() {
  const { store, home } = useShop()
  const props = home.page?.data.root?.props ?? {}
  return lookClass(store.theme?.palette ?? props.palette, props.font) + styleClass(props.designStyle)
}

const SOCIALS = [
  ['facebook', 'Facebook'],
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
] as const

export function Footer({ onChangeStore }: { onChangeStore?: () => void }) {
  const { store, collections } = useShop()
  const look = useThemeLook()
  const info = store.theme?.footer ?? {}
  const socials = SOCIALS.filter(([key]) => info[key])
  const contact = info.phone || info.email || info.address
  return (
    <footer className={`site-footer sec-theme ${look}`} style={{ '--footer-cols': 1 + (contact ? 1 : 0) + (socials.length ? 1 : 0) } as CSSProperties}>
      <div>
        <strong>{store.name}</strong>
        <p>{info.about ?? t('Thanks for visiting. Browse the catalog to see what we have.')}</p>
      </div>
      <div>
        <strong>{t('Shop')}</strong>
        <a href="#/collections/all">{t('Catalog')}</a>
        {collections.map((c) => (
          <a key={c.id} href={`#/collections/${c.slug}`}>
            {c.name}
          </a>
        ))}
      </div>
      {contact ? (
        <div>
          <strong>{t('Contact')}</strong>
          {info.phone ? <a href={`tel:${info.phone.replace(/[^\d+]/g, '')}`}>{info.phone}</a> : null}
          {info.email ? <a href={`mailto:${info.email}`}>{info.email}</a> : null}
          {info.address ? <p>{info.address}</p> : null}
        </div>
      ) : null}
      {socials.length ? (
        <div>
          <strong>{t('Follow us')}</strong>
          {socials.map(([key, label]) => (
            <a key={key} href={info[key]} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          ))}
        </div>
      ) : null}
      <div className="footer-note">
        &copy; {new Date().getFullYear()} {store.name}. {t('Powered by Hula.')}
        {onChangeStore ? (
          <button type="button" className="link" onClick={onChangeStore}>
            {t('Change store')}
          </button>
        ) : null}
      </div>
    </footer>
  )
}
