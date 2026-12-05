import type { PageData } from '../builder/sections'

export type Theme = {
  logoUrl?: string
  announcement?: string
  menu?: string[] // collection slugs; missing = every collection
  palette?: string // missing = follow the home page
  accent?: string
  language?: 'vi' | 'en' // storefront language, missing = Vietnamese
  footer?: { about?: string; phone?: string; email?: string; address?: string; facebook?: string; instagram?: string; tiktok?: string }
}

export type Store = { id: string; slug: string; name: string; currency: string; status?: 'ACTIVE' | 'SUSPENDED'; theme?: Theme | null }

export type PublishedPage = { slug: string; title: string; version: number; data: PageData }

export type Collection = { id: string; name: string; slug: string; metafields?: Record<string, string | number | boolean> }

export type Variant = {
  id: string
  sku: string | null
  price: string
  compareAtPrice: string | null
  stock: number
  optionValues: Record<string, string>
}

export type Product = {
  id: string
  name: string
  description: string | null
  vendor: string | null
  tags: string[]
  seoTitle: string | null
  seoDescription: string | null
  status: 'DRAFT' | 'ACTIVE'
  createdAt: string
  category: { slug: string; name: string } | null
  collections: Array<{ collection: Collection }>
  images: Array<{ id: string; url: string; alt: string | null }>
  modelUrl?: string | null
  options: Array<{ id: string; name: string; values: Array<{ id: string; value: string }> }>
  variants: Variant[]
  metafields?: Record<string, string | number | boolean>
}
