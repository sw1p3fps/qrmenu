import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const SUPABASE_ANON_KEY = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '')
const DIRECT_SUPABASE_URL = String(import.meta.env.VITE_SUPABASE_ORIGIN || '').replace(/\/$/, '')

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !DIRECT_SUPABASE_URL) {
  throw new Error('Задайте VITE_SUPABASE_URL, VITE_SUPABASE_ORIGIN и VITE_SUPABASE_ANON_KEY')
}

const DIRECT_SUPABASE_ORIGIN = new URL(DIRECT_SUPABASE_URL).origin
// Сохраняет тот же localStorage-ключ авторизации, что использовался до прокси.
const AUTH_STORAGE_KEY = `sb-${new URL(DIRECT_SUPABASE_ORIGIN).hostname.split('.')[0]}-auth-token`

// Ограничение времени: обычные запросы — 15 секунд, Storage — 60 секунд.
// GET/HEAD автоматически повторяются один раз при сетевом сбое или тайм-ауте.
async function safeFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const original = new Request(input, init)
  const method = original.method.toUpperCase()
  const canRetry = method === 'GET' || method === 'HEAD'
  const pathname = new URL(original.url).pathname
  const timeoutMs = pathname.startsWith('/storage/v1/') ? 60_000 : 15_000

  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController()
    const abortFromCaller = () => controller.abort(original.signal.reason)
    if (original.signal.aborted) abortFromCaller()
    else original.signal.addEventListener('abort', abortFromCaller, { once: true })

    const timer = setTimeout(
      () => controller.abort(new DOMException('Время ожидания запроса истекло', 'TimeoutError')),
      timeoutMs,
    )

    try {
      const response = await fetch(new Request(original, { signal: controller.signal }))
      // Читаем тело под тем же тайм-аутом, чтобы соединение не зависало после заголовков.
      const body = method === 'HEAD' || [204, 205, 304].includes(response.status)
        ? null
        : await response.arrayBuffer()

      return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      })
    } catch (error) {
      if (original.signal.aborted || !canRetry || attempt >= 1) throw error
    } finally {
      clearTimeout(timer)
      original.signal.removeEventListener('abort', abortFromCaller)
    }
  }
}

export const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storageKey: AUTH_STORAGE_KEY },
  global: { fetch: safeFetch },
})

export const VENUE = import.meta.env.VITE_VENUE || 'hookah-land'

export type Row = {
  id: string
  name: string
  sort: number
  image: string | null
  hidden: boolean
  note?: string | null
  description?: string | null
  volume?: string | null
  price?: number | null
  category_id?: string
}

export type Cat = Row & { products: Row[] }
export type Data = {
  venue: { id: string; name: string; address: string }
  cats: Cat[]
}

const KEY = 'hl_menu_' + VENUE
const PROXY_ORIGIN = new URL(SUPABASE_URL).origin

// Старые записи меню могли содержать прямые ссылки на *.supabase.co.
// Переписываем их на proxy origin, включая localStorage и public/menu.json.
function proxyImageUrl(value: string | null | undefined): string | null {
  if (!value) return null

  try {
    const imageUrl = new URL(value)
    const isDirectSupabaseUrl = imageUrl.origin === DIRECT_SUPABASE_ORIGIN

    if (!isDirectSupabaseUrl) return value

    const proxyUrl = new URL(PROXY_ORIGIN)
    imageUrl.protocol = proxyUrl.protocol
    imageUrl.host = proxyUrl.host
    return imageUrl.toString()
  } catch {
    return value
  }
}

function normalizeData(data: Data): Data {
  return {
    ...data,
    cats: (data.cats || []).map((category) => ({
      ...category,
      image: proxyImageUrl(category.image),
      products: (category.products || []).map((product) => ({
        ...product,
        image: proxyImageUrl(product.image),
      })),
    })),
  }
}

export function getCached(): Data | undefined {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null') as Data | null
    if (!Array.isArray(raw?.cats)) return undefined
    const data = normalizeData(raw)
    // Обновляем старые прямые URL в уже существующем кэше.
    localStorage.setItem(KEY, JSON.stringify(data))
    return data
  } catch {
    return undefined
  }
}

// Статическая копия меню с вашего домена для самого первого открытия.
export async function getSnapshot(): Promise<Data | undefined> {
  try {
    const response = await fetch(import.meta.env.BASE_URL + 'menu.json', { cache: 'no-cache' })
    if (!response.ok) return undefined
    const data = await response.json() as Data
    return Array.isArray(data?.cats) ? normalizeData(data) : undefined
  } catch {
    return undefined
  }
}

const bySort = (a: Row, b: Row) => a.sort - b.sort

// Один запрос вместо двух.
export async function load(): Promise<Data> {
  const { data, error } = await db
    .from('venues')
    .select('id,name,address,categories(*,products(*))')
    .eq('slug', VENUE)
    .single()

  if (error) throw error
  if (!data) throw new Error('Сервер вернул пустой ответ при загрузке меню')

  const { categories = [], ...venue } = data as unknown as Data['venue'] & { categories: Cat[] }
  const result = normalizeData({
    venue,
    cats: categories
      .sort(bySort)
      .map((category) => ({
        ...category,
        products: (category.products || []).sort(bySort),
      })),
  })

  try {
    localStorage.setItem(KEY, JSON.stringify(result))
  } catch {
    // Кэш необязателен: нехватка места в localStorage не должна ломать меню.
  }

  return result
}
