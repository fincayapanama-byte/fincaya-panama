// Supabase Edge Function: avisos de FincaYa (centro de notificaciones + push al celular).
// - GET  ?vapid=1                         → clave pública para suscribirse (se crea sola la primera vez)
// - POST { event, listing_id|comment_id|farm_id|report_id|price_id } → lo llaman los disparadores de la base de datos
// - POST { event: 'daily_prices' | 'expiring' } → lo llaman las tareas diarias (pg_cron)
// - POST { event: 'test' } con sesión     → aviso de prueba al propio usuario
// Cada evento se valida contra la base de datos y se registra para no repetirse.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const env = (k: string) => Deno.env.get(k) ?? ''
const SITE = env('SITE_URL') || 'https://fincayapanama.com'
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const json = (b: unknown, status = 200) => Response.json(b, { status, headers: cors })

async function vapid() {
  const { data } = await db.from('app_secrets').select('value').eq('key', 'vapid').maybeSingle()
  if (data?.value?.publicKey) return data.value
  const k = webpush.generateVAPIDKeys()
  await db.from('app_secrets').upsert({ key: 'vapid', value: k })
  return k
}

// Solo la base de datos (disparadores y tareas diarias) conoce este secreto: lo envía en x-notify-secret
let notifySecret = ''
async function fromDatabase(req: Request) {
  if (!notifySecret) {
    const { data } = await db.from('app_secrets').select('value').eq('key', 'notify_secret').maybeSingle()
    notifySecret = typeof data?.value === 'string' ? data.value : ''
  }
  const got = req.headers.get('x-notify-secret') || ''
  if (!notifySecret || got.length !== notifySecret.length) return false
  let diff = 0
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ notifySecret.charCodeAt(i)
  return diff === 0
}

// Registra la clave del evento; si ya existía, devuelve false (evento repetido)
async function once(key: string) {
  const { error } = await db.from('notify_log').insert({ key })
  return !error
}

type Msg = { kind: string; title: string; body: string; url: string }

// ---------- Celulares con la app nativa (Firebase Cloud Messaging) ----------
// Requiere el secret FIREBASE_SERVICE_ACCOUNT (JSON de la cuenta de servicio). Sin él, solo se usa Web Push.
let fcmCache: { token: string; exp: number } | null = null
const b64url = (x: ArrayBuffer | string) => {
  const b = typeof x === 'string' ? new TextEncoder().encode(x) : new Uint8Array(x)
  let s = ''; b.forEach((c) => { s += String.fromCharCode(c) })
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
async function fcmAccess(sa: { client_email: string; private_key: string }) {
  if (fcmCache && fcmCache.exp > Date.now() + 60000) return fcmCache.token
  const iat = Math.floor(Date.now() / 1000)
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 }))
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[A-Z ]+-----/g, '').replace(/\s/g, '')), (c) => c.charCodeAt(0))
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${claim}`))
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64url(sig)}` }),
  })
  const j = await r.json()
  if (!j.access_token) throw new Error(j.error_description || j.error || 'Sin token de Firebase')
  fcmCache = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 }
  return fcmCache.token
}

async function sendFcm(userIds: string[], m: { kind: string; title: string; body: string; url: string }) {
  const raw = env('FIREBASE_SERVICE_ACCOUNT')
  if (!raw) return 0
  try {
    const sa = JSON.parse(raw)
    const { data: toks } = await db.from('fcm_tokens').select('id,token').in('user_id', userIds)
    if (!toks?.length) return 0
    const access = await fcmAccess(sa)
    let ok = 0
    await Promise.all(toks.map(async (t: { id: string; token: string }) => {
      try {
        const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
          method: 'POST', headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: { token: t.token, notification: { title: m.title, body: m.body }, data: { url: m.url, kind: m.kind },
            android: { priority: 'HIGH', notification: { tag: m.kind, color: '#0B5D3B', icon: 'ic_notification_icon' } } } }),
        })
        if (r.ok) ok++
        else if (r.status === 404 || r.status === 400) {
          const e = await r.json().catch(() => ({}))
          if (/UNREGISTERED|NOT_FOUND|INVALID_ARGUMENT/.test(JSON.stringify(e))) await db.from('fcm_tokens').delete().eq('id', t.id)
        }
      } catch (_) { /* un celular caído no detiene a los demás */ }
    }))
    return ok
  } catch (_) { return 0 }
}

async function deliver(userIds: string[], m: Msg) {
  if (!userIds.length) return { users: 0, pushes: 0 }
  await db.from('notifications').insert(userIds.map((user_id) => ({ user_id, ...m })))
  const [web, app] = await Promise.all([sendWebPush(userIds, m), sendFcm(userIds, m)])
  return { users: userIds.length, pushes: web + app, app }
}

async function sendWebPush(userIds: string[], m: Msg) {
  const { data: subs } = await db.from('push_subscriptions').select('*').in('user_id', userIds)
  if (!subs?.length) return 0
  const k = await vapid()
  webpush.setVapidDetails('mailto:hola@fincayapanama.com', k.publicKey, k.privateKey)
  let ok = 0
  const payload = JSON.stringify({ title: m.title, body: m.body, url: m.url, tag: m.kind })
  await Promise.all(subs.map(async (s: any) => {
    try {
      const req = webpush.generateRequestDetails({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 })
      const r = await fetch(req.endpoint, { method: 'POST', headers: req.headers as Record<string, string>, body: req.body })
      if (r.status === 404 || r.status === 410) await db.from('push_subscriptions').delete().eq('id', s.id)
      else if (r.ok) ok++
    } catch (_) { /* un dispositivo caído no detiene a los demás */ }
  }))
  return ok
}

// ¿Está activado este aviso del admin? (si la tabla aún no existe o falla la lectura, se envía)
async function enabled(key: string) {
  try {
    const { data, error } = await db.from('admin_notify_settings').select('enabled').eq('key', key).maybeSingle()
    return error || !data ? true : data.enabled !== false
  } catch (_) { return true }
}
const today = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10) // fecha en Panamá (UTC-5)
const skipped = () => json({ ok: true, skipped: true })

const admins = async () => ((await db.from('profiles').select('id').eq('role', 'admin')).data || []).map((p) => p.id)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const url = new URL(req.url)
    if (req.method === 'GET' && url.searchParams.get('vapid')) return json({ publicKey: (await vapid()).publicKey })
    const body = await req.json().catch(() => ({}))

    // Aviso de prueba para el usuario con sesión
    if (body.event === 'test') {
      const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '')
      const { data: auth } = await db.auth.getUser(jwt)
      if (!auth?.user) return json({ ok: false, error: 'sin sesión' }, 401)
      return json({ ok: true, ...(await deliver([auth.user.id], { kind: 'test', title: '🔔 Notificaciones activadas', body: 'Así te avisaremos de clientes, comentarios y anuncios.', url: `${SITE}/panel` })) })
    }

    // El resto de eventos solo los puede pedir la base de datos
    if (!(await fromDatabase(req))) return json({ ok: false, error: 'no autorizado' }, 401)

    if (body.event === 'listing_created' || body.event === 'listing_status') {
      const { data: l }: { data: any } = await db.from('listings').select('id,title,slug,status,owner_id,reject_reason,farm:farms(name)').eq('id', body.listing_id).maybeSingle()
      if (!l) return json({ ok: false, error: 'no existe' }, 404)
      if (body.event === 'listing_created') {
        if (l.status !== 'pendiente' || !(await enabled('listing_pending')) || !(await once(`created:${l.id}:${new Date().toISOString().slice(0, 13)}`))) return skipped()
        return json({ ok: true, ...(await deliver(await admins(), { kind: 'admin_pending', title: '🆕 Anuncio por aprobar', body: `${l.title} — ${l.farm?.name || ''}`.trim(), url: `${SITE}/admin/anuncios` })) })
      }
      if (!['aprobado', 'rechazado'].includes(l.status) || !(await once(`status:${l.id}:${l.status}`))) return json({ ok: true, skipped: true })
      const m: Msg = l.status === 'aprobado'
        ? { kind: 'listing_approved', title: '✅ Tu anuncio fue publicado', body: `"${l.title}" ya está visible en FincaYa Panamá.`, url: `${SITE}/anuncio/${l.slug}` }
        : { kind: 'listing_rejected', title: '⚠️ Tu anuncio necesita cambios', body: l.reject_reason ? `Motivo: ${l.reject_reason}` : `Revisa "${l.title}" en tu panel.`, url: `${SITE}/panel` }
      return json({ ok: true, ...(await deliver([l.owner_id], m)) })
    }

    if (body.event === 'comment') {
      const { data: c }: { data: any } = await db.from('comments').select('id,network,author_name,message,listing:listings(owner_id,title)').eq('id', body.comment_id).maybeSingle()
      if (!c?.listing || !(await once(`comment:${c.id}`))) return json({ ok: true, skipped: true })
      const red = c.network === 'instagram' ? 'Instagram' : 'Facebook'
      return json({ ok: true, ...(await deliver([c.listing.owner_id], { kind: 'comment', title: `💬 Comentario en ${red}`, body: `${c.author_name || 'Alguien'}: ${String(c.message).slice(0, 120)}`, url: `${SITE}/panel/comentarios` })) })
    }
    // Vendedor: alguien tocó el botón de WhatsApp de su anuncio (máx. un aviso por anuncio cada hora)
    if (body.event === 'contact') {
      const { data: l }: { data: any } = await db.from('listings').select('id,title,slug,owner_id,status').eq('id', body.listing_id).maybeSingle()
      if (!l || l.status !== 'aprobado' || !(await once(`contact:${l.id}:${new Date().toISOString().slice(0, 13)}`))) return skipped()
      return json({ ok: true, ...(await deliver([l.owner_id], { kind: 'listing_contact', title: '📲 Alguien quiere comunicarse contigo', body: `Tocaron el botón de WhatsApp de "${l.title}". Atiende pronto el mensaje.`, url: `${SITE}/panel` })) })
    }

    // Admin: finca, productor o vendedor nuevo
    if (body.event === 'farm_created') {
      const { data: f }: { data: any } = await db.from('farms').select('id,name,province,district').eq('id', body.farm_id).maybeSingle()
      if (!f || !(await enabled('new_farm')) || !(await once(`farm:${f.id}`))) return skipped()
      return json({ ok: true, ...(await deliver(await admins(), { kind: 'admin_farm', title: '🏡 Nuevo registro', body: `${f.name} — ${[f.district, f.province].filter(Boolean).join(', ')}`, url: `${SITE}/admin/fincas` })) })
    }

    // Admin: anuncio reportado
    if (body.event === 'report_created') {
      const { data: r }: { data: any } = await db.from('reports').select('id,reason,listing:listings(title)').eq('id', body.report_id).maybeSingle()
      if (!r || !(await enabled('listing_report')) || !(await once(`report:${r.id}`))) return skipped()
      return json({ ok: true, ...(await deliver(await admins(), { kind: 'admin_report', title: '🚩 Anuncio reportado', body: `${r.listing?.title || 'Anuncio'}: ${String(r.reason || '').slice(0, 100)}`, url: `${SITE}/admin/reportes` })) })
    }

    // Admin: precio reportado por un productor
    if (body.event === 'price_reported') {
      const { data: p }: { data: any } = await db.from('prices').select('id,product_name,price,unit,market,approved,created_by').eq('id', body.price_id).maybeSingle()
      if (!p || p.approved || !p.created_by || !(await enabled('price_report')) || !(await once(`price:${p.id}`))) return skipped()
      return json({ ok: true, ...(await deliver(await admins(), { kind: 'admin_price', title: '💲 Precio reportado por aprobar', body: `${p.product_name}: B/. ${Number(p.price).toFixed(2)}${p.unit ? ` / ${p.unit}` : ''}${p.market ? ` — ${p.market}` : ''}`, url: `${SITE}/admin/precios` })) })
    }

    // Admin: recordatorio diario para publicar el post de precios (7:30 a. m., tras la sincronización del IMA)
    if (body.event === 'daily_prices') {
      if (!(await enabled('daily_prices')) || !(await once(`daily_prices:${today()}`))) return skipped()
      const { count } = await db.from('prices').select('id', { count: 'exact', head: true }).eq('date', today()).eq('approved', true).eq('is_reference', false)
      const msg: Msg = count
        ? { kind: 'admin_daily_prices', title: '📊 Toca publicar los precios del día', body: `Ya hay ${count} precios de hoy. Publica el post en Instagram y Facebook.`, url: `${SITE}/admin/marca` }
        : { kind: 'admin_daily_prices', title: '📊 Precios del día pendientes', body: 'Aún no se sincronizan los precios de hoy. Revisa la sección de precios antes de publicar.', url: `${SITE}/admin/precios` }
      return json({ ok: true, ...(await deliver(await admins(), msg)) })
    }

    // Admin: resumen diario de anuncios que vencen pronto
    if (body.event === 'expiring') {
      if (!(await enabled('listing_expiring')) || !(await once(`expiring:${today()}`))) return skipped()
      const now = new Date(); const limit = new Date(Date.now() + 3 * 864e5)
      const { count } = await db.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'aprobado').gte('expires_at', now.toISOString()).lte('expires_at', limit.toISOString())
      if (!count) return skipped()
      return json({ ok: true, ...(await deliver(await admins(), { kind: 'admin_expiring', title: '⏳ Anuncios por vencer', body: `${count} anuncio${count === 1 ? ' vence' : 's vencen'} en los próximos 3 días.`, url: `${SITE}/admin/anuncios` })) })
    }

    return json({ ok: false, error: 'evento desconocido' }, 400)
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500)
  }
})
