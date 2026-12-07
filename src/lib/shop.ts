import { createContext, useContext } from 'react'
import type { Collection, Product, PublishedPage, Store } from './types'
import type { InstalledApp } from '../builder/sections'

export type Shop = {
  store: Store
  products: Product[] // ACTIVE only
  productsLoading: boolean
  collectionsLoading: boolean
  collections: Collection[]
  money: (amount: number | string) => string
  // published home page, loaded once: BuilderPage renders it, header/footer take its palette/font
  home: { page: PublishedPage | null; loading: boolean }
  apps: InstalledApp[] // installed third-party apps, their blocks render on builder pages
  // look of the builder page being viewed (pageLook); the header/footer pages render with it
  look?: Record<string, unknown>
  setLook: (look?: Record<string, unknown>) => void
}

export const ShopContext = createContext<Shop>(null as unknown as Shop)
export const useShop = () => useContext(ShopContext)
