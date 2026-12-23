// Capa de datos única: Supabase si hay credenciales, si no MODO DEMO (localStorage).
import { createClient } from '@supabase/supabase-js'
import * as seed from './demoData'
import { slugify } from './config'

const URL = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
export const DEMO = !URL || !KEY
export const supabase = DEMO ? null : createClient(URL, KEY)

// ---------- Entrar con Google dentro de la app de Android (Capacitor) ----------
const NATIVE_REDIRECT = 'com.fincayapanama.app://login'
const isNativeApp = () => { try { return !!window.Capacitor?.isNativePlatform?.() } catch { return false } }
const nativePlugin = (n) => { try { const c = window.Capacitor; return c?.Plugins?.[n] || c?.registerPlugin?.(n) || null } catch { return null } }
let oauthListening = false
// Cliente aparte solo para este acceso, con flujo PKCE: el enlace de regreso trae un código de un solo uso en vez de
// la sesión, y ese código solo sirve junto con la clave que se queda guardada en este celular.
// El cliente principal sigue igual para que los enlaces de los correos abran en cualquier navegador.
let googleClient = null
function googleAuth() {
  if (!googleClient) {
    const mem = {}
    const esClave = (k) => k.includes('code-verifier') // lo único que debe sobrevivir si Android cierra la app mientras se elige la cuenta
    googleClient = createClient(URL, KEY, {
      auth: {
        flowType: 'pkce', storageKey: 'fy-google', autoRefreshToken: false, detectSessionInUrl: false,
        storage: {
          getItem: (k) => (esClave(k) ? localStorage.getItem(k) : mem[k] ?? null),
          setItem: (k, v) => { if (esClave(k)) localStorage.setItem(k, v); else mem[k] = v },
          removeItem: (k) => { if (esClave(k)) localStorage.removeItem(k); else delete mem[k] },
        },
      },
    })
  }
  return googleClient.auth
}
// Las claves ya usadas (o de intentos a medias) no se quedan en el celular
const borrarClavesGoogle = () => { try { Object.keys(localStorage).filter((k) => k.startsWith('fy-google')).forEach((k) => localStorage.removeItem(k)) } catch { /* sin almacenamiento */ } }
// El enlace de regreso solo se acepta si este celular inició "Entrar con Google" hace menos de 10 minutos
const OAUTH_PENDING = 'fy_oauth_pending'
const markOAuth = () => { try { localStorage.setItem(OAUTH_PENDING, String(Date.now())) } catch { /* sin almacenamiento */ } }
const takeOAuth = () => {
  try { const t = Number(localStorage.getItem(OAUTH_PENDING) || 0); localStorage.removeItem(OAUTH_PENDING); return t > 0 && Date.now() - t < 10 * 60 * 1000 } catch { return false }
}
function listenOAuth() {
  if (DEMO || oauthListening || !isNativeApp()) return
  const A = nativePlugin('App'); if (!A) return
  oauthListening = true
  A.addListener('appUrlOpen', async (ev) => {
    const url = String(ev?.url || '')
    if (!url.startsWith(NATIVE_REDIRECT)) return
    if (!takeOAuth()) return // enlace que no viene de un inicio de sesión hecho en este celular
    try { await nativePlugin('Browser')?.close?.() } catch { /* ya cerrado */ }
    // Solo se acepta el código de un solo uso; un enlace que traiga la sesión directamente se ignora
    const code = new URLSearchParams(url.split('#')[0].split('?')[1] || '').get('code')
    if (!code) return
    try {
      const { data, error } = await googleAuth().exchangeCodeForSession(code)
      if (error) throw error
      const { access_token, refresh_token } = data.session
      const res = await supabase.auth.setSession({ access_token, refresh_token })
      if (res.error) throw res.error
      borrarClavesGoogle()
      window.location.assign('/panel')
    } catch { borrarClavesGoogle() /* si falla, la persona puede intentar de nuevo */ }
  })
}
if (typeof window !== 'undefined') listenOAuth()

// =============================== DEMO ===============================
const STORE_KEY = 'agro-demo-v2'
const SESSION_KEY = 'agro-demo-session'
const clone = (x) => JSON.parse(JSON.stringify(x))
let mem = null
const load = () => {
  if (mem) return mem
  try { mem = JSON.parse(localStorage.getItem(STORE_KEY)) } catch { mem = null }
  if (!mem) mem = clone(seed)
  return mem
}
const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(mem)) } catch { /* sin storage */ } }
const uid = (p) => `${p}-${Math.random().toString(36).slice(2, 9)}`
const listeners = new Set()
const emit = (u) => listeners.forEach((fn) => fn(u))
let demoUser = null
try { demoUser = JSON.parse(localStorage.getItem(SESSION_KEY)) } catch { /* */ }

export const resetDemo = () => { mem = clone(seed); save() }

const withFarm = (l) => {
  const db = load()
  return { ...l, farm: db.farms.find((f) => f.id === l.farm_id), category: db.categories.find((c) => c.slug === l.category_slug) }
}
const matchCat = (l, cat) => {
  if (!cat) return true
  if (l.category_slug === cat) return true
  const c = load().categories.find((x) => x.slug === l.category_slug)
  return c?.parent_slug === cat
}

// ============================ helpers SB ============================
const ok = ({ data, error }) => { if (error) throw error; return data }
// Mensajes de acceso en español (Supabase los devuelve en inglés)
const authMsg = (err) => {
  const m = String(err?.message || '')
  if (/invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos. Si no la recuerdas, usa «¿Olvidaste tu contraseña?».'
  if (/email not confirmed/i.test(m)) return 'Falta confirmar tu correo. Revisa tu bandeja de entrada y la carpeta de spam.'
  if (/already registered|already been registered/i.test(m)) return 'Ese correo ya tiene cuenta. Entra o recupera tu contraseña.'
  if (/at least \d+ characters/i.test(m)) return 'La contraseña debe tener al menos 8 caracteres.'
  if (/rate limit|only request this after|too many/i.test(m)) return 'Espera un minuto antes de volver a intentarlo.'
  if (/same password|different from the old/i.test(m)) return 'La nueva contraseña debe ser distinta a la anterior.'
  if (/session missing|not authenticated|jwt/i.test(m)) return 'El enlace venció. Pide uno nuevo desde «¿Olvidaste tu contraseña?».'
  return m || 'No se pudo completar. Inténtalo de nuevo.'
}
const authOk = (res) => { if (res?.error) throw new Error(authMsg(res.error)); return res.data }
const SEL = '*, farm:farms(*), category:categories(*)'
const childSlugs = async (cat) => {
  const cats = await api.categories()
  const kids = cats.filter((c) => c.parent_slug === cat).map((c) => c.slug)
  return kids.length ? [cat, ...kids] : [cat]
}


export { toJpeg } from './image'
import { toJpeg, isHeic, urlToJpeg } from './image'

function summarizePrices(rows) {
  const by = {}
  for (const p of rows || []) {
    const k = `${p.product_slug}|${p.unit}|${p.province || ''}|${p.market || ''}|${p.source}`
    ;(by[k] ||= []).push(p)
  }
  return Object.values(by).map((g) => {
    const s = g.sort((a, b) => a.date.localeCompare(b.date))
    const last = s.at(-1), prev = s.at(-2)
    return { ...last, values: s.map((x) => Number(x.price)), change: prev ? (last.price - prev.price) / prev.price : 0 }
  }).sort((a, b) => a.product_name.localeCompare(b.product_name))
}

export const api = {
  // ---------------- Auth ----------------
  async currentUser() {
    if (DEMO) return demoUser
    const { data } = await supabase.auth.getUser()
    if (!data.user) return null
    const prof = ok(await supabase.from('profiles').select('*').eq('id', data.user.id).single())
    return { ...prof, email: data.user.email }
  },
  onAuth(fn) {
    if (DEMO) { listeners.add(fn); return () => listeners.delete(fn) }
    const { data } = supabase.auth.onAuthStateChange(async () => fn(await api.currentUser()))
    return () => data.subscription.unsubscribe()
  },
  async demoLogin(id) {
    demoUser = load().profiles.find((p) => p.id === id) || null
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(demoUser)) } catch { /* */ }
    emit(demoUser); return demoUser
  },
  async signIn(email, password) {
    if (DEMO) {
      const p = load().profiles.find((x) => x.email === email)
      if (!p) throw new Error('En modo demo usa los botones de acceso rápido.')
      return api.demoLogin(p.id)
    }
    authOk(await supabase.auth.signInWithPassword({ email, password }))
  },
  async signInWithGoogle() {
    if (DEMO) throw new Error('No disponible en modo demo.')
    if (isNativeApp()) {
      // App de Android: Google no permite iniciar sesión dentro de la app, así que se abre el navegador del celular y se vuelve con un enlace
      listenOAuth()
      const B = nativePlugin('Browser')
      if (!B) throw new Error('Esta versión de la app no permite entrar con Google. Actualiza FincaYa desde Google Play o entra con tu correo.')
      const { data, error } = await googleAuth().signInWithOAuth({ provider: 'google', options: { redirectTo: NATIVE_REDIRECT, skipBrowserRedirect: true } })
      if (error) throw error
      markOAuth()
      await B.open({ url: data.url })
      return
    }
    authOk(await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/panel` } }))
  },
  async requestPasswordReset(email) {
    if (DEMO) throw new Error('No disponible en modo demo.')
    authOk(await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/restablecer-contrasena` }))
  },
  async setNewPassword(password) {
    if (DEMO) throw new Error('No disponible en modo demo.')
    authOk(await supabase.auth.updateUser({ password }))
  },
  async hasRecoverySession() {
    if (DEMO) return false
    const { data } = await supabase.auth.getSession()
    return !!data?.session
  },
  async signUp({ email, password, full_name, phone }) {
    if (DEMO) {
      const p = { id: uid('u'), email, full_name, whatsapp: phone, role: 'productor', blocked: false, created_at: new Date().toISOString() }
      load().profiles.push(p); save(); return api.demoLogin(p.id)
    }
    authOk(await supabase.auth.signUp({ email, password, options: { data: { full_name, phone } } }))
  },
  async signOut() {
    if (DEMO) { demoUser = null; try { localStorage.removeItem(SESSION_KEY) } catch { /* */ } emit(null); return }
    // Si es la app nativa, este celular deja de recibir los avisos de la cuenta que sale
    try { const t = localStorage.getItem('fy_fcm_token'); if (t) await supabase.rpc('remove_fcm_token', { p_token: t }) } catch { /* sin almacenamiento o sin red */ }
    // En el navegador, lo mismo con los avisos web (máximo 5 s para no trabar el cierre de sesión)
    if (!isNativeApp() && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const quitarAvisosWeb = async () => {
        const reg = await navigator.serviceWorker.getRegistration()
        const sub = await reg?.pushManager?.getSubscription()
        if (sub) { await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe() }
      }
      try { await Promise.race([quitarAvisosWeb(), new Promise((r) => setTimeout(r, 5000))]) } catch { /* sin red */ }
    }
    try { localStorage.removeItem('fy_push_user') } catch { /* sin almacenamiento */ }
    await supabase.auth.signOut()
  },

  // ---------------- Público ----------------
  async categories() {
    if (DEMO) return load().categories
    return ok(await supabase.from('categories').select('*').order('sort'))
  },
  async listings({ category, province, q, featured, limit = 60, sort = 'recent' } = {}) {
    if (DEMO) {
      let r = load().listings.filter((l) => l.status === 'aprobado')
        .filter((l) => matchCat(l, category))
        .filter((l) => !province || l.province === province)
        .filter((l) => !featured || l.featured)
        .filter((l) => !q || `${l.title} ${l.breed || ''} ${l.description || ''} ${l.district || ''}`.toLowerCase().includes(q.toLowerCase()))
      r.sort((a, b) => sort === 'price' ? (a.price ?? 1e9) - (b.price ?? 1e9) : (b.featured - a.featured) || b.created_at.localeCompare(a.created_at))
      return r.slice(0, limit).map(withFarm)
    }
    let qb = supabase.from('listings').select(SEL).eq('status', 'aprobado').limit(limit)
    if (category) qb = qb.in('category_slug', await childSlugs(category))
    if (province) qb = qb.eq('province', province)
    if (featured) qb = qb.eq('featured', true)
    if (q) qb = qb.or(`title.ilike.%${q}%,breed.ilike.%${q}%,description.ilike.%${q}%`)
    qb = sort === 'price' ? qb.order('price', { ascending: true }) : qb.order('featured', { ascending: false }).order('created_at', { ascending: false })
    return ok(await qb)
  },
  async listing(slug) {
    if (DEMO) { const l = load().listings.find((x) => x.slug === slug); return l ? withFarm(l) : null }
    return ok(await supabase.from('listings').select(SEL).eq('slug', slug).maybeSingle())
  },
  async farm(slug) {
    if (DEMO) {
      const db = load(); const f = db.farms.find((x) => x.slug === slug)
      if (!f) return null
      return { ...f, listings: db.listings.filter((l) => l.farm_id === f.id && l.status === 'aprobado').map(withFarm) }
    }
    const f = ok(await supabase.from('farms').select('*').eq('slug', slug).maybeSingle())
    if (!f) return null
    f.listings = ok(await supabase.from('listings').select(SEL).eq('farm_id', f.id).eq('status', 'aprobado').order('created_at', { ascending: false }))
    return f
  },
  // Fincas con ubicación para el mapa. Si la finca no marcó actividades, se deducen de sus anuncios.
  async mapFarms() {
    const cats = await api.categories()
    const rootOf = (slug) => { const c = cats.find((x) => x.slug === slug); return c?.parent_slug || slug }
    let farms, ls
    if (DEMO) {
      const db = load(); farms = db.farms.filter((f) => f.lat != null && f.show_on_map !== false)
      ls = db.listings.filter((l) => l.status === 'aprobado')
    } else {
      farms = ok(await supabase.from('farms').select('id,slug,name,lat,lng,district,province,logo_url,verified,activities,show_on_map').not('lat', 'is', null)) || []
      farms = farms.filter((f) => f.show_on_map !== false)
      ls = ok(await supabase.from('listings').select('farm_id,category_slug').eq('status', 'aprobado')) || []
    }
    return farms.map((f) => {
      const fromListings = [...new Set(ls.filter((l) => l.farm_id === f.id).map((l) => rootOf(l.category_slug)))]
      return { ...f, activities: f.activities?.length ? f.activities : fromListings }
    })
  },
  async farms({ province } = {}) {
    if (DEMO) return load().farms.filter((f) => !province || f.province === province)
    let qb = supabase.from('farms').select('*').order('verified', { ascending: false }).order('created_at', { ascending: false })
    if (province) qb = qb.eq('province', province)
    return ok(await qb)
  },
  // Devuelve un resumen por producto: último precio, variación y serie para la tendencia
  async prices({ days = 30, market = null } = {}) {
    const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10)
    if (DEMO) return summarizePrices(load().prices.filter((p) => p.approved && p.date >= since && (!market || p.market === market)))
    const rows = ok(await supabase.rpc('prices_summary', { p_days: days, p_market: market }))
    return (rows || []).map((r) => ({
      ...r,
      values: (r.series || []).map(Number),
      change: r.prev_price ? (Number(r.price) - Number(r.prev_price)) / Number(r.prev_price) : 0,
    }))
  },
  // Historial completo de un mercado (con fechas), para comparar semanas y graficar tendencias
  async priceHistory({ market = 'Merca Panamá', days = 35 } = {}) {
    const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10)
    if (DEMO) return load().prices.filter((p) => p.approved && p.date >= since && p.market === market)
    const out = []
    for (let from = 0; from < 20000; from += 1000) {
      const rows = ok(await supabase.from('prices').select('product_slug,product_name,unit,price,date,source')
        .eq('approved', true).eq('market', market).eq('source', 'IMA').gte('date', since)
        .order('date', { ascending: true }).order('product_slug').range(from, from + 999)) || []
      out.push(...rows)
      if (rows.length < 1000) break
    }
    return out
  },
  // Historial de un producto (todas las fuentes y mercados)
  async productPrices(slug, { days = 60 } = {}) {
    const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10)
    if (DEMO) return load().prices.filter((p) => p.approved && p.product_slug === slug && p.date >= since).sort((a, b) => b.date.localeCompare(a.date))
    return ok(await supabase.from('prices').select('product_slug,product_name,unit,price,price_min,price_max,market,origin,source,source_url,date')
      .eq('product_slug', slug).eq('approved', true).gte('date', since).order('date', { ascending: false }).limit(2000)) || []
  },
  async priceMarkets({ days = 30 } = {}) {
    if (DEMO) {
      const by = {}
      for (const p of load().prices) if (p.market) by[p.market] = (by[p.market] || 0) + 1
      return Object.entries(by).map(([market, n]) => ({ market, n })).sort((a, b) => b.n - a.n)
    }
    return ok(await supabase.rpc('price_markets', { p_days: days })) || []
  },
  async ads(placement) {
    if (DEMO) return load().ad_slots.filter((a) => a.active && a.placement === placement)
    return ok(await supabase.from('ad_slots').select('*').eq('active', true).eq('placement', placement))
  },
  async track(listingId, kind) {
    if (DEMO) { const l = load().listings.find((x) => x.id === listingId); if (l) { l[kind === 'view' ? 'views' : 'contacts']++; save() } return }
    await supabase.rpc('track_listing', { p_id: listingId, p_kind: kind })
  },
  async report(listingId, reason, details) {
    if (DEMO) { load().reports.push({ id: uid('r'), listing_id: listingId, reason, details, status: 'abierto', created_at: new Date().toISOString() }); save(); return }
    ok(await supabase.from('reports').insert({ listing_id: listingId, reason, details }))
  },

  // ---------------- Favoritos (en el navegador si no hay sesión o en demo) ----------------
  async favoriteIds(user) {
    if (DEMO || !user) { try { return JSON.parse(localStorage.getItem('agro-favs')) || [] } catch { return [] } }
    return ok(await supabase.from('favorites').select('listing_id')).map((r) => r.listing_id)
  },
  async toggleFavorite(user, listingId) {
    const ids = await api.favoriteIds(user)
    const on = !ids.includes(listingId)
    if (DEMO || !user) {
      const next = on ? [...ids, listingId] : ids.filter((x) => x !== listingId)
      try { localStorage.setItem('agro-favs', JSON.stringify(next)) } catch { /* */ }
      return on
    }
    if (on) ok(await supabase.from('favorites').insert({ user_id: user.id, listing_id: listingId }))
    else ok(await supabase.from('favorites').delete().eq('user_id', user.id).eq('listing_id', listingId))
    return on
  },
  async favoriteListings(user) {
    const ids = await api.favoriteIds(user)
    if (!ids.length) return []
    if (DEMO) return load().listings.filter((l) => ids.includes(l.id)).map(withFarm)
    return ok(await supabase.from('listings').select(SEL).in('id', ids))
  },
  async provinceCounts() {
    const rows = DEMO ? load().listings.filter((l) => l.status === 'aprobado') : ok(await supabase.from('listings').select('province').eq('status', 'aprobado'))
    return rows.reduce((m, r) => ({ ...m, [r.province]: (m[r.province] || 0) + 1 }), {})
  },

  // ---------------- Productor ----------------
  async myFarm(user) {
    if (DEMO) return load().farms.find((f) => f.owner_id === user.id) || null
    return ok(await supabase.from('farms').select('*').eq('owner_id', user.id).maybeSingle())
  },
  async saveFarm(user, farm) {
    const { listings: _l, ...clean } = farm
    for (const k of ['name', 'district', 'address', 'instagram', 'tiktok', 'facebook', 'website', 'email']) if (typeof clean[k] === 'string') clean[k] = clean[k].trim()
    if (clean.website) {
      const w = /^https?:\/\//i.test(clean.website) ? clean.website : `https://${clean.website}`
      let valido = false
      try { const u = new globalThis.URL(w); valido = (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') } catch { valido = false }
      if (!valido) throw new Error('El sitio web no es válido. Escríbelo así: https://tusitio.com')
      clean.website = w
    }
    const row = { ...clean, owner_id: user.id, slug: farm.slug || `${slugify(farm.name)}-${Math.random().toString(36).slice(2, 6)}` }
    if (DEMO) {
      const db = load(); const i = db.farms.findIndex((f) => f.id === farm.id)
      if (i >= 0) db.farms[i] = { ...db.farms[i], ...row }
      else db.farms.push({ ...row, id: uid('f'), verified: false, created_at: new Date().toISOString() })
      save(); return api.myFarm(user)
    }
    delete row.verified
    return ok(await supabase.from('farms').upsert(row).select().single())
  },
  async myListings(user) {
    if (DEMO) return load().listings.filter((l) => l.owner_id === user.id).map(withFarm).sort((a, b) => b.created_at.localeCompare(a.created_at))
    return ok(await supabase.from('listings').select(SEL).eq('owner_id', user.id).order('created_at', { ascending: false }))
  },
  async uploadImage(user, file) {
    const jpg = await toJpeg(file)
    if (DEMO) return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(jpg) })
    const path = `${user.id}/${Date.now()}-${slugify(file.name.replace(/\.[^.]+$/, ''))}.jpg`
    ok(await supabase.storage.from('fotos').upload(path, jpg, { cacheControl: '31536000', contentType: 'image/jpeg' }))
    return supabase.storage.from('fotos').getPublicUrl(path).data.publicUrl
  },
  async createListing(user, farm, l) {
    const row = { ...l, farm_id: farm.id, owner_id: user.id, status: 'pendiente', featured: false,
      province: l.province || farm.province, district: l.district || farm.district,
      slug: `${slugify(`${l.title} ${farm.district || farm.province}`)}-${Math.random().toString(36).slice(2, 7)}` }
    if (DEMO) {
      const full = { ...row, id: uid('l'), views: 0, contacts: 0, created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 30 * 864e5).toISOString() }
      load().listings.push(full); save(); return full
    }
    return ok(await supabase.from('listings').insert(row).select().single())
  },
  async updateMyListing(id, patch) {
    if (DEMO) { const l = load().listings.find((x) => x.id === id); Object.assign(l, patch); save(); return l }
    return ok(await supabase.from('listings').update(patch).eq('id', id).select().single())
  },
  async deleteMyListing(id) {
    if (DEMO) { const db = load(); db.listings = db.listings.filter((l) => l.id !== id); save(); return }
    ok(await supabase.from('listings').delete().eq('id', id))
  },
  // ---- Avisos (centro de notificaciones) ----
  async notifications(user) {
    if (DEMO) { const db = load(); return (db.notifications ||= [
      { id: 'n1', kind: 'listing_approved', title: '✅ Tu anuncio fue publicado', body: '"Lechones Landrace de alta genética" ya está visible.', url: '/anuncio/lechones-landrace-penonome-l1', created_at: new Date(Date.now() - 36e5).toISOString() },
      { id: 'n2', kind: 'comment', title: '💬 Comentario en Instagram', body: 'María: ¿Todavía tienen lechones?', url: '/panel/comentarios', created_at: new Date(Date.now() - 864e5).toISOString(), read_at: new Date().toISOString() },
    ]).filter(() => user) }
    return ok(await supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(60)) || []
  },
  async unreadCount(user) {
    if (DEMO) return (await api.notifications(user)).filter((n) => !n.read_at).length
    const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', user.id).is('read_at', null)
    return count || 0
  },
  async markAllRead(user) {
    if (DEMO) { const db = load(); (db.notifications || []).forEach((n) => { n.read_at ||= new Date().toISOString() }); save(); return }
    ok(await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).is('read_at', null))
  },
  async vapidKey() {
    const r = await fetch(`${URL}/functions/v1/notify?vapid=1`); return (await r.json()).publicKey
  },
  async savePushSubscription(user, sub) {
    const j = sub.toJSON()
    ok(await supabase.from('push_subscriptions').upsert({ user_id: user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_agent: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' }))
  },
  async saveFcmToken(user, token) {
    if (DEMO) return
    ok(await supabase.rpc('register_fcm_token', { p_token: token }))
  },
  async removeFcmToken(token) {
    if (!DEMO && token) await supabase.rpc('remove_fcm_token', { p_token: token })
  },
  async removePushSubscription(endpoint) {
    if (!DEMO) await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint)
  },
  async testNotification() {
    const { data, error } = await supabase.functions.invoke('notify', { body: { event: 'test' } })
    if (error) throw error
    return data
  },
  async myComments(user) {
    if (DEMO) {
      const db = load(); const mine = new Set(db.listings.filter((l) => l.owner_id === user.id).map((l) => l.id))
      return db.comments.filter((c) => mine.has(c.listing_id)).map((c) => ({ ...c, listing: db.listings.find((l) => l.id === c.listing_id) }))
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
    }
    return ok(await supabase.from('comments').select('*, listing:listings(title, slug)').order('created_at', { ascending: false }))
  },
  async replyComment(id, reply) {
    if (DEMO) { const c = load().comments.find((x) => x.id === id); Object.assign(c, { reply, replied_at: new Date().toISOString() }); save(); return }
    // La función publica la respuesta en Facebook/Instagram y la guarda si Meta la acepta
    const { data, error } = await supabase.functions.invoke('reply-comment', { body: { comment_id: id, reply } })
    if (error) throw new Error('No se pudo enviar la respuesta. Inténtalo de nuevo.')
    if (!data?.ok) throw new Error(data?.error || 'No se pudo enviar la respuesta.')
    return data
  },
  async reportPrice(user, p) {
    const row = { ...p, created_by: user.id, approved: false, is_reference: false, source: 'Reporte de productores', date: new Date().toISOString().slice(0, 10) }
    if (DEMO) { load().prices.push({ ...row, id: uid('p') }); save(); return }
    ok(await supabase.from('prices').insert(row))
  },

  // ---------------- Admin ----------------
  admin: {
    async stats() {
      if (DEMO) {
        const db = load(); const by = (s) => db.listings.filter((l) => l.status === s).length
        return { users: db.profiles.length, farms: db.farms.length, verified: db.farms.filter((f) => f.verified).length,
          approved: by('aprobado'), pending: by('pendiente'), views: db.listings.reduce((s, l) => s + l.views, 0),
          contacts: db.listings.reduce((s, l) => s + l.contacts, 0), reports: db.reports.filter((r) => r.status === 'abierto').length,
          comments: db.comments.length, unanswered: db.comments.filter((c) => !c.reply).length,
          posts: db.social_posts.filter((p) => p.status === 'publicado').length }
      }
      const count = async (t, f = (q) => q) => (await f(supabase.from(t).select('*', { count: 'exact', head: true }))).count || 0
      const ls = ok(await supabase.from('listings').select('views, contacts'))
      return {
        users: await count('profiles'), farms: await count('farms'), verified: await count('farms', (q) => q.eq('verified', true)),
        approved: await count('listings', (q) => q.eq('status', 'aprobado')), pending: await count('listings', (q) => q.eq('status', 'pendiente')),
        views: ls.reduce((s, l) => s + l.views, 0), contacts: ls.reduce((s, l) => s + l.contacts, 0),
        reports: await count('reports', (q) => q.eq('status', 'abierto')), comments: await count('comments'),
        unanswered: await count('comments', (q) => q.is('reply', null)), posts: await count('social_posts', (q) => q.eq('status', 'publicado')),
      }
    },
    async listings(status) {
      if (DEMO) return load().listings.filter((l) => !status || l.status === status).map(withFarm).sort((a, b) => b.created_at.localeCompare(a.created_at))
      let q = supabase.from('listings').select(SEL).order('created_at', { ascending: false })
      if (status) q = q.eq('status', status)
      return ok(await q)
    },
    async setListing(id, patch, { socialImage } = {}) {
      if (patch.status === 'aprobado') patch.approved_at = new Date().toISOString()
      if (DEMO) {
        const db = load(); const l = db.listings.find((x) => x.id === id); Object.assign(l, patch)
        if (patch.status === 'aprobado' && !db.social_posts.some((p) => p.listing_id === id))
          ['facebook', 'instagram'].forEach((n) => db.social_posts.push({ id: uid('s'), listing_id: id, network: n, status: 'pendiente', created_at: new Date().toISOString() }))
        save(); return
      }
      ok(await supabase.from('listings').update(patch).eq('id', id))
      if (patch.status === 'aprobado') await supabase.functions.invoke('publish-social', { body: { listing_id: id, image_url: socialImage } }).catch(() => {})
    },
    async users() {
      if (DEMO) return load().profiles
      return ok(await supabase.from('profiles').select('*').order('created_at', { ascending: false }))
    },
    async setUser(id, patch) {
      if (DEMO) { Object.assign(load().profiles.find((p) => p.id === id), patch); save(); return }
      ok(await supabase.from('profiles').update(patch).eq('id', id))
    },
    async farms() { return api.farms() },
    // Borra la finca y, en cascada, sus anuncios, comentarios, favoritos y reportes
    async deleteFarm(id) {
      if (DEMO) { const db = load(); db.farms = db.farms.filter((f) => f.id !== id); db.listings = db.listings.filter((l) => l.farm_id !== id); save(); return }
      const { data, error } = await supabase.rpc('admin_delete_farm', { p_id: id })
      if (error) throw new Error(`No se pudo borrar la finca: ${error.message}`)
      if (!data) throw new Error('La finca ya no existe o no se pudo borrar.')
    },
    async setFarm(id, patch) {
      if (DEMO) { Object.assign(load().farms.find((f) => f.id === id), patch); save(); return }
      ok(await supabase.from('farms').update(patch).eq('id', id))
    },
    async prices() {
      if (DEMO) return [...load().prices].sort((a, b) => b.date.localeCompare(a.date))
      return ok(await supabase.from('prices').select('*').order('date', { ascending: false }).limit(300))
    },
    async savePrice(p) {
      if (DEMO) {
        const db = load(); const i = db.prices.findIndex((x) => x.id === p.id)
        if (i >= 0) db.prices[i] = { ...db.prices[i], ...p }; else db.prices.push({ ...p, id: uid('p'), approved: true })
        save(); return
      }
      ok(await supabase.from('prices').upsert({ approved: true, ...p }))
    },
    async deletePrice(id) {
      if (DEMO) { const db = load(); db.prices = db.prices.filter((p) => p.id !== id); save(); return }
      ok(await supabase.from('prices').delete().eq('id', id))
    },
    async ads() {
      if (DEMO) return load().ad_slots
      return ok(await supabase.from('ad_slots').select('*').order('created_at', { ascending: false }))
    },
    async saveAd(a) {
      if (DEMO) {
        const db = load(); const i = db.ad_slots.findIndex((x) => x.id === a.id)
        if (i >= 0) db.ad_slots[i] = { ...db.ad_slots[i], ...a }; else db.ad_slots.push({ impressions: 0, clicks: 0, ...a, id: uid('a') })
        save(); return
      }
      ok(await supabase.from('ad_slots').upsert(a))
    },
    async notifySettings() {
      if (DEMO) return [
        { key: 'listing_pending', label: 'Anuncios por aprobar', description: 'Cuando un usuario publica un anuncio nuevo.', enabled: true },
        { key: 'daily_prices', label: 'Recordatorio de precios del día', description: 'Cada mañana, para publicar el post de precios en redes.', enabled: true },
        { key: 'new_farm', label: 'Nuevos registros', description: 'Cuando se registra una finca, productor o vendedor.', enabled: true },
        { key: 'listing_report', label: 'Reportes de anuncios', description: 'Cuando alguien reporta un anuncio por estafa o precio falso.', enabled: true },
        { key: 'price_report', label: 'Precios reportados', description: 'Cuando un productor reporta un precio por aprobar.', enabled: true },
        { key: 'listing_expiring', label: 'Anuncios por vencer', description: 'Resumen diario de anuncios que vencen en los próximos 3 días.', enabled: true },
      ]
      try { return ok(await supabase.from('admin_notify_settings').select('*').order('sort')) || [] } catch { return [] }
    },
    async setNotifySetting(key, enabled) {
      if (DEMO) return
      ok(await supabase.from('admin_notify_settings').update({ enabled, updated_at: new Date().toISOString() }).eq('key', key))
    },
    async reports() {
      if (DEMO) { const db = load(); return db.reports.map((r) => ({ ...r, listing: db.listings.find((l) => l.id === r.listing_id) })) }
      return ok(await supabase.from('reports').select('*, listing:listings(title, slug)').order('created_at', { ascending: false }))
    },
    async resolveReport(id) {
      if (DEMO) { load().reports.find((r) => r.id === id).status = 'resuelto'; save(); return }
      ok(await supabase.from('reports').update({ status: 'resuelto' }).eq('id', id))
    },
    async social() {
      if (DEMO) { const db = load(); return db.social_posts.map((p) => ({ ...p, listing: db.listings.find((l) => l.id === p.listing_id) })).sort((a, b) => b.created_at.localeCompare(a.created_at)) }
      return ok(await supabase.from('social_posts').select('*, listing:listings(title, slug)').order('created_at', { ascending: false }))
    },
    // Repara fotos HEIC (no se ven en Chrome/Android): las convierte a JPG y actualiza el anuncio
    async repairListingImages(user, l) {
      const imgs = l.images || []; let fixed = 0; const out = []
      for (const url of imgs) {
        try {
          const head = await fetch(url, { headers: { Range: 'bytes=0-31' } }).then((r) => r.blob())
          if (await isHeic(head)) {
            const jpg = await urlToJpeg(url)
            const path = `${user.id}/${Date.now()}-reparada-${fixed}.jpg`
            ok(await supabase.storage.from('fotos').upload(path, jpg, { cacheControl: '31536000', contentType: 'image/jpeg' }))
            out.push(supabase.storage.from('fotos').getPublicUrl(path).data.publicUrl); fixed++
          } else out.push(url)
        } catch { out.push(url) }
      }
      if (fixed) ok(await supabase.from('listings').update({ images: out }).eq('id', l.id))
      return { fixed, images: out }
    },
    // Permite volver a publicar un anuncio en redes (borra primero la publicación mala en Facebook/Instagram)
    async resetSocial(listingId) {
      if (DEMO) return
      ok(await supabase.from('social_posts').update({ status: 'error', error: 'reintento manual' }).eq('listing_id', listingId))
    },
    async publishNow(listingId, socialImage) {
      if (DEMO) { load().social_posts.filter((p) => p.listing_id === listingId).forEach((p) => { p.status = 'publicado'; p.permalink = '#' }); save(); return }
      ok(await supabase.functions.invoke('publish-social', { body: { listing_id: listingId, image_url: socialImage } }))
    },
    async syncComments(days = 30) {
      if (DEMO) return { ok: true, posts: 0, checked: 0, found: 0, added: 0, errors: [] }
      const { data, error } = await supabase.functions.invoke('sync-comments', { body: { days } })
      if (error) throw error
      if (data && data.ok === false) throw new Error(data.error || 'No se pudo consultar')
      return data
    },
    async syncIma(days = 2) {
      if (DEMO) return { ok: true, days, upserted: 0, detail: { demo: 'En modo demo no se consulta el IMA' } }
      const { data, error } = await supabase.functions.invoke('sync-precios-ima', { body: { days } })
      if (error) throw error
      return data
    },
    async syncLog() {
      if (DEMO) return []
      return ok(await supabase.from('price_sync_log').select('*').order('ran_at', { ascending: false }).limit(5))
    },
    async brandPosts() {
      if (DEMO) return load().brand_posts || []
      return ok(await supabase.from('brand_posts').select('*').order('created_at', { ascending: false }).limit(50))
    },
    async publishBrand({ message, image_url, networks }) {
      if (DEMO) {
        const db = load(); db.brand_posts = db.brand_posts || []
        const results = Object.fromEntries(networks.map((n) => [n, n === 'instagram' && !image_url ? 'error: Instagram requiere una imagen' : 'publicado (demo)']))
        db.brand_posts.unshift({ id: uid('b'), message, image_url, networks, results, created_at: new Date().toISOString() }); save()
        return { ok: true, results }
      }
      const { data, error } = await supabase.functions.invoke('publish-social', { body: { brand: { message, image_url, networks } } })
      if (error) throw error
      return data
    },
    async comments() {
      if (DEMO) { const db = load(); return db.comments.map((c) => ({ ...c, listing: db.listings.find((l) => l.id === c.listing_id) })) }
      return ok(await supabase.from('comments').select('*, listing:listings(title, slug)').order('created_at', { ascending: false }))
    },
  },
}
