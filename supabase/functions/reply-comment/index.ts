// Supabase Edge Function: responde un comentario de Facebook o Instagram desde FincaYa.
// La puede llamar el dueño del anuncio (o un admin). Publica la respuesta en la red social y, solo si
// Meta la acepta, la guarda en la tabla comments.
// Secrets: META_PAGE_ID, META_PAGE_TOKEN
// Permiso de Meta: instagram_manage_comments. Solo se responde automáticamente en Instagram;
// los comentarios de Facebook se responden a mano en Facebook.
import { createClient } from 'npm:@supabase/supabase-js@2'

const GRAPH = 'https://graph.facebook.com/v23.0'
const env = (k: string) => Deno.env.get(k) ?? ''
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (b: unknown, status = 200) => Response.json(b, { status, headers: cors })
// Nunca devolver el token de Meta dentro de un mensaje de error
const errText = (e: unknown) => String((e as Error)?.message ?? e).replace(/access_token=[^&\s)"']+/gi, 'access_token=***').slice(0, 500)

let pageToken = ''
async function token() {
  if (pageToken) return pageToken
  const t = env('META_PAGE_TOKEN')
  try {
    const r = await (await fetch(`${GRAPH}/${env('META_PAGE_ID')}?fields=access_token&access_token=${t}`)).json()
    pageToken = r.access_token || t
  } catch { pageToken = t }
  return pageToken
}

async function post(path: string, params: Record<string, string>) {
  const body = new URLSearchParams({ ...params, access_token: await token() })
  const r = await fetch(`${GRAPH}/${path}`, { method: 'POST', body })
  const j = await r.json()
  if (!r.ok || j.error) throw new Error(j.error?.message || `Graph ${r.status}`)
  return j
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '')
    const { data: auth } = await db.auth.getUser(jwt)
    if (!auth?.user) return json({ ok: false, error: 'Inicia sesión para responder.' }, 401)

    const { comment_id, reply } = await req.json().catch(() => ({}))
    const text = String(reply ?? '').trim()
    if (!comment_id || !text) return json({ ok: false, error: 'Escribe tu respuesta.' }, 400)
    if (text.length > 2000) return json({ ok: false, error: 'La respuesta es muy larga (máximo 2000 letras).' }, 400)

    const { data: c } = await db.from('comments').select('id, listing_id, social_post_id, network, external_comment_id, reply').eq('id', comment_id).maybeSingle()
    if (!c) return json({ ok: false, error: 'No encontramos ese comentario.' }, 404)

    // Solo el dueño del anuncio o un admin, y nunca una cuenta bloqueada
    const { data: prof } = await db.from('profiles').select('role, blocked').eq('id', auth.user.id).single()
    if (prof?.blocked) return json({ ok: false, error: 'Tu cuenta está bloqueada. Escríbenos si crees que es un error.' }, 403)
    const { data: l } = await db.from('listings').select('owner_id').eq('id', c.listing_id).maybeSingle()
    if (prof?.role !== 'admin' && l?.owner_id !== auth.user.id) return json({ ok: false, error: 'Ese comentario no es de tu anuncio.' }, 403)
    if (c.reply) return json({ ok: false, error: 'Ya respondiste este comentario.' }, 409)

    // Facebook: no se responde desde la app (se contesta a mano en Facebook)
    if (c.external_comment_id && c.network === 'facebook') {
      return json({ ok: false, error: 'Los comentarios de Facebook se responden directamente en Facebook.' })
    }

    // Instagram: publicar la respuesta
    let sent = false
    if (c.external_comment_id && c.network === 'instagram') {
      // El comentario debe venir de la publicación de Instagram de ESTE anuncio (la guardan meta-webhook o sync-comments)
      const { data: sp } = c.social_post_id
        ? await db.from('social_posts').select('id').eq('id', c.social_post_id).eq('listing_id', c.listing_id).eq('network', 'instagram').maybeSingle()
        : { data: null }
      if (!sp) return json({ ok: false, error: 'Este comentario no corresponde a la publicación de tu anuncio en Instagram.' }, 409)
      try {
        await post(`${c.external_comment_id}/replies`, { message: text })
        sent = true
      } catch (e) {
        return json({ ok: false, error: `No se pudo publicar la respuesta en Instagram: ${errText(e)}` })
      }
    }

    const { error } = await db.from('comments').update({ reply: text, replied_at: new Date().toISOString() }).eq('id', c.id)
    if (error) return json({ ok: false, error: `La respuesta se publicó pero no se pudo guardar: ${error.message}`, sent })
    return json({ ok: true, sent })
  } catch (e) {
    return json({ ok: false, error: errText(e) }, 500)
  }
})
