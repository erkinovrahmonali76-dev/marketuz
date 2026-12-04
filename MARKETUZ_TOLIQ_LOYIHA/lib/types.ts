export type Category = {
  id: number
  slug: string
  name_uz: string
  name_ru: string
  icon: string
  sort_order: number
}

export type Subcategory = {
  id: number
  category_id: number
  slug: string
  name_uz: string
  name_ru: string
}

export type Profile = {
  id: string
  full_name: string
  avatar_url: string | null
  region: string | null
  bio: string | null
  telegram: string | null
  role: 'user' | 'admin'
  is_blocked: boolean
  rating_avg: number
  rating_count: number
  created_at: string
}

export type Product = {
  id: string
  seller_id: string
  title: string
  description: string
  price: number
  old_price: number | null
  category_id: number
  subcategory_id: number | null
  condition: 'new' | 'used'
  weight_kg: number | null
  region: string
  district: string | null
  delivery: boolean
  phone: string
  telegram: string | null
  images: string[]
  status: 'pending' | 'approved' | 'rejected' | 'hidden' | 'sold'
  rejection_reason: string | null
  views: number
  favorites_count: number
  created_at: string
}

export type ProductCardData = Pick<
  Product,
  'id' | 'title' | 'price' | 'old_price' | 'images' | 'region' | 'condition' | 'delivery' | 'created_at'
>

export const PRODUCT_CARD_FIELDS = 'id,title,price,old_price,images,region,condition,delivery,created_at'
