import { createPortal } from 'react-dom'
import { APP_MODE } from '../lib/appmode'
import { Bell } from './Notify'
import { IcoFacebook, IcoInstagram, IcoTikTok, IcoWhatsApp } from './icons'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { BRAND, money, waLink, timeAgo } from '../lib/config'
import { api, DEMO } from '../lib/api'
import { useAuth } from '../lib/auth'

// ---------- SEO en el navegador (los bots reciben HTML desde /api/seo) ----------
const DEFAULT_TITLE = `${BRAND.name} | Anuncios Agropecuarios y Fincas en Panamá`
const DEFAULT_DESC = 'Encuentra ganado, lechones, productos agrícolas, maquinaria y productores en Panamá. Explora fincas por provincia y publica tus anuncios agropecuarios.'
const setMeta = (attr, key, content) => {
  let m = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!m) { m = document.createElement('meta'); m.setAttribute(attr, key); document.head.appendChild(m) }
  m.setAttribute('content', content)
}
export function Seo({ title, description, jsonld, noindex }) {
  const { pathname } = useLocation()
  useEffect(() => {
    const full = title ? `${title} | ${BRAND.name}` : DEFAULT_TITLE
    const desc = description || DEFAULT_DESC
    const url = `${BRAND.url}${pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/'}`
    document.title = full
    setMeta('name', 'description', desc)
    setMeta('property', 'og:title', full)
    setMeta('property', 'og:description', desc)
    setMeta('property', 'og:url', url)
    let c = document.getElementById('seo-canonical')
    if (!c) { c = document.createElement('link'); c.rel = 'canonical'; c.id = 'seo-canonical'; document.head.appendChild(c) }
    c.href = url
    if (noindex) {
      let r = document.getElementById('seo-robots')
      if (!r) { r = document.createElement('meta'); r.name = 'robots'; r.id = 'seo-robots'; document.head.appendChild(r) }
      r.content = 'noindex, follow'
    }
    // Al salir de la página se quitan para que otra ruta sin <Seo> no herede el canonical ni el noindex
    return () => { document.getElementById('seo-canonical')?.remove(); document.getElementById('seo-robots')?.remove() }
  }, [title, description, pathname, noindex])
  useEffect(() => {
    let s = document.getElementById('jsonld')
    if (jsonld) {
      if (!s) { s = document.createElement('script'); s.type = 'application/ld+json'; s.id = 'jsonld'; document.head.appendChild(s) }
      s.textContent = JSON.stringify(jsonld)
    } else if (s) s.remove()
  }, [title, description, jsonld])
  return null
}

// ---------- Layout ----------
export function Header() {
  const { user } = useAuth()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const submit = (e) => { e.preventDefault(); nav(`/buscar?q=${encodeURIComponent(q)}`); setOpen(false) }
  return (
    <header className="hdr">
      {DEMO && <div className="demo-bar">Modo demo: datos de ejemplo guardados solo en este navegador. Conecta Supabase para producción.</div>}
      <div className="hdr__in">
        <Link to="/" className="brand" aria-label={`${BRAND.name}, inicio`}>
          <img src="/logo.svg" alt={BRAND.name} width="1280" height="512" />
        </Link>
        <form className="hdr__search" onSubmit={submit} role="search">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿Qué estás buscando?" aria-label="Buscar" />
          <button className="btn btn--fill btn--sm">Buscar</button>
        </form>
        {user && <Bell user={user} />}
        <button className="hdr__burger" onClick={() => setOpen(!open)} aria-label={open ? 'Cerrar menú' : 'Menú'} aria-expanded={open}>{open ? '✕' : '☰'}</button>
        {open && <div className="hdr__backdrop" onClick={() => setOpen(false)} />}
        <nav className={`hdr__nav ${open ? 'is-open' : ''}`} onClick={(e) => { if (e.target.closest('a')) setOpen(false) }}>
          <form className="hdr__msearch" onSubmit={submit} role="search">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿Qué estás buscando?" aria-label="Buscar" />
            <button className="btn btn--fill btn--sm">Buscar</button>
          </form>
          <NavLink to="/buscar">Directorio</NavLink>
          <NavLink to="/fincas">Fincas</NavLink>
          <NavLink to="/mapa">Mapa</NavLink>
          <NavLink to="/precios">Precios del día</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
          {user ? <NavLink to="/panel">Mi panel</NavLink> : <NavLink to="/entrar">Entrar</NavLink>}
          <Link to="/publicar" className="btn btn--fill btn--sm">Publicar anuncio</Link>
        </nav>
      </div>
    </header>
  )
}

// Versión instalada de la app de Android (ej. "Versión 2.0.8 (108)"). La informa el propio celular; en la web no se muestra.
function AppVersion() {
  const [v, setV] = useState(null)
  useEffect(() => {
    let alive = true
    try {
      const C = window.Capacitor
      if (!C?.isNativePlatform?.()) return undefined
      const A = C.Plugins?.App || C.registerPlugin?.('App')
      A?.getInfo?.()?.then((i) => { if (alive && i?.version) setV(i) })?.catch(() => {})
    } catch { /* sin plugin: no se muestra */ }
    return () => { alive = false }
  }, [])
  if (!v) return null
  return <p className="wrap muted ftr__copy">Versión {v.version}{v.build ? ` (${v.build})` : ''}</p>
}

export function Footer() {
  return (
    <footer className="ftr">
      <div className="wrap ftr__grid">
        <div>
          <img className="ftr__logo" src="/logo-blanco.svg" alt={BRAND.name} width="1280" height="512" loading="lazy" />
          <p className="muted">{BRAND.tagline} Compra, vende y conecta con el agro panameño.</p>
          <p className="ftr__social social">
            <a href={`https://instagram.com/${BRAND.instagram}`} target="_blank" rel="noopener" className="social__btn social__btn--ig" aria-label="Instagram"><IcoInstagram /></a>
            <a href={`https://facebook.com/${BRAND.facebook}`} target="_blank" rel="noopener" className="social__btn social__btn--fb" aria-label="Facebook"><IcoFacebook /></a>
            <a href={`https://tiktok.com/@${BRAND.tiktok}`} target="_blank" rel="noopener" className="social__btn social__btn--tt" aria-label="TikTok"><IcoTikTok /></a>
          </p>
        </div>
        <div>
          <p className="ftr__h">Explora</p>
          <Link to="/c/ganaderia">Ganadería</Link><Link to="/c/porcicultura">Porcicultura</Link>
          <Link to="/c/agricultura">Agricultura</Link><Link to="/c/insumos">Insumos</Link>
          <Link to="/c/maquinaria">Maquinaria y equipos</Link><Link to="/c/servicios">Servicios</Link>
        </div>
        <div>
          <p className="ftr__h">Plataforma</p>
          <Link to="/precios">Precios del día</Link><Link to="/fincas">Directorio de fincas</Link><Link to="/mapa">Mapa de fincas</Link>
          <Link to="/seguridad">Ayuda y compra segura</Link>
          <Link to="/acerca">Acerca de nosotros</Link>
          <Link to="/preguntas-frecuentes">Preguntas frecuentes</Link>
          <Link to="/privacidad">Términos y privacidad</Link>
          <Link to="/eliminar-cuenta">Eliminar mi cuenta</Link>
          <a href={waLink(BRAND.whatsapp, `Hola ${BRAND.name}`)} target="_blank" rel="noopener" className="ftr__wa"><IcoWhatsApp size={18} /> Soporte por WhatsApp</a>
        </div>
      </div>
      <p className="wrap muted ftr__copy">© {new Date().getFullYear()} {BRAND.name}. Los anuncios son responsabilidad de quien los publica. Los precios publicados son de referencia.</p>
      <AppVersion />
    </footer>
  )
}

// ---------- Tarjetas y piezas ----------
// Compartir un anuncio. En el celular normal usa el menú del sistema; en la app (que no lo tiene)
// abre una hoja propia con WhatsApp, Facebook, Telegram, mensaje y copiar enlace.
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true } catch { /* sigue */ }
  try {
    const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok
  } catch { return false }
}

function ShareSheet({ title, text, url, onClose }) {
  const [copied, setCopied] = useState(false)
  const msg = `${text || title}\n${url}`
  const enc = encodeURIComponent
  const opts = [
    ['WhatsApp', `https://wa.me/?text=${enc(msg)}`, '#25D366', 'M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.7-5.2A8.5 8.5 0 1 1 21 12z'],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`, '#1877F2', 'M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v7h4v-7h3l1-4h-4V8z'],
    ['Telegram', `https://t.me/share/url?url=${enc(url)}&text=${enc(text || title)}`, '#229ED9', 'M22 3L2 11l6 2 2 7 3-4 5 4z'],
    ['Mensaje', `sms:?&body=${enc(msg)}`, '#0B5D3B', 'M4 5h16v11H8l-4 4z'],
  ]
  const copy = async () => { setCopied(await copyText(url)); setTimeout(() => setCopied(false), 2200) }
  return createPortal(
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Compartir anuncio">
      <button type="button" className="sheet__veil" aria-label="Cerrar" onClick={onClose} />
      <div className="sheet__box">
        <span className="sheet__grab" aria-hidden="true" />
        <p className="sheet__t">Compartir anuncio</p>
        <p className="sheet__s">{title}</p>
        <div className="sheet__grid">
          {opts.map(([name, href, color, d]) => (
            <a key={name} className="sheet__opt" href={href} target="_blank" rel="noopener" onClick={onClose}>
              <span className="sheet__ico" style={{ background: color }}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg></span>{name}
            </a>
          ))}
          <button type="button" className="sheet__opt" onClick={copy}>
            <span className="sheet__ico" style={{ background: '#66756C' }}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg></span>{copied ? '¡Copiado!' : 'Copiar enlace'}
          </button>
        </div>
        <button type="button" className="btn btn--ghost sheet__close" onClick={onClose}>Cerrar</button>
      </div>
    </div>,
    document.body,
  )
}

export function ShareButton({ title, text, url, mini }) {
  const [open, setOpen] = useState(false)
  const link = () => url || window.location.href
  const go = async (e) => {
    e.preventDefault(); e.stopPropagation()
    if (!window.Capacitor?.isNativePlatform?.() && navigator.share) {
      try { await navigator.share({ title, text, url: link() }); return } catch (err) { if (err?.name === 'AbortError') return }
    }
    setOpen(true)
  }
  return (
    <span className={`sharewrap ${mini ? 'sharewrap--mini' : ''}`} onClick={(e) => e.stopPropagation()}>
      <button type="button" className={mini ? 'fav sharebtn' : 'fav fav--big sharebtn'} aria-label="Compartir anuncio" onClick={go}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6" /></svg>
      </button>
      {open && <ShareSheet title={title} text={text} url={link()} onClose={() => setOpen(false)} />}
    </span>
  )
}

export function FavButton({ id, big }) {
  const { favs, toggleFav } = useAuth()
  const on = favs.includes(id)
  return (
    <button type="button" className={`fav ${on ? 'is-on' : ''} ${big ? 'fav--big' : ''}`} aria-pressed={on}
      aria-label={on ? 'Quitar de favoritos' : 'Guardar en favoritos'}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFav(id) }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.2 3.4 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.6 0 6 3.7 4.5 7.3C19.5 16.4 12 21 12 21z" /></svg>
    </button>
  )
}

export function ListingCard({ l }) {
  const img = l.images?.[0]
  return (
    <Link to={`/anuncio/${l.slug}`} className="card lcard">
      <div className="lcard__img" style={img ? { backgroundImage: `url(${img})` } : undefined} role={img ? 'img' : undefined} aria-label={img ? l.title : undefined}>
        {!img && <span className="lcard__noimg">{l.category?.name || 'Sin foto'}</span>}
        {l.featured && <span className="tag tag--accent lcard__flag">Destacado</span>}
        {APP_MODE && <ShareButton mini title={l.title} text={`${l.title} — ${money(l.price)} / ${l.unit} en ${BRAND.name}`} url={`${window.location.origin}/anuncio/${l.slug}`} />}
        <FavButton id={l.id} />
      </div>
      <div className="lcard__body">
        <p className="lcard__cat">{l.category?.name}{l.breed ? ` · ${l.breed}` : ''}</p>
        <h3 className="lcard__title">{l.title}</h3>
        <p className="lcard__price">{money(l.price)}<span> / {l.unit}</span></p>
        <p className="lcard__meta">
          <span className="lcard__farm"><span className="lcard__fn">{l.farm?.name}</span>{l.farm?.verified && <Verified />}</span>
          <span className="lcard__sep"> · </span>
          <span className="lcard__loc">{[l.district, l.province].map((x) => (x || '').trim()).filter(Boolean).join(', ')}</span>
        </p>
        <p className="lcard__ago">{timeAgo(l.created_at)}</p>
        <span className="lcard__cta">Ver detalles</span>
      </div>
    </Link>
  )
}

export const Verified = () => <span className="verified" title="Finca verificada">✔ Verificada</span>

export function Grid({ items, empty = 'No hay anuncios con esos filtros todavía.' }) {
  if (!items) return APP_MODE ? <div className="grid" aria-busy="true">{[0, 1, 2, 3].map((k) => <div key={k} className="lcard skel"><div className="skel__img" /><div className="skel__l" /><div className="skel__l skel__l--s" /></div>)}</div> : <Loading />
  if (!items.length) return <p className="empty">{empty}</p>
  return <div className="grid">{items.map((l) => <ListingCard key={l.id} l={l} />)}</div>
}

export const Loading = () => (APP_MODE ? <div className="spin" role="status" aria-label="Cargando" /> : <p className="muted loading">Cargando…</p>)

export function Sparkline({ values, w = 120, h = 32, stretch = false }) {
  if (!values?.length) return null
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - 3 - ((v - min) / span) * (h - 6)}`).join(' ')
  const up = values.at(-1) >= values[0]
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="spark" aria-hidden="true" preserveAspectRatio={stretch ? 'none' : undefined}>
      <polyline points={pts} fill="none" stroke={up ? 'var(--green)' : 'var(--red)'} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

// Agrupa precios por producto: último valor, variación y serie
export function summarizePrices(rows) {
  const by = {}
  for (const p of rows || []) {
    const k = `${p.product_slug}|${p.unit}|${p.province || ''}|${p.source}`
    ;(by[k] ||= { ...p, series: [] }).series.push(p)
  }
  return Object.values(by).map((g) => {
    const s = g.series.sort((a, b) => a.date.localeCompare(b.date))
    const last = s.at(-1), prev = s.at(-2)
    return { ...last, values: s.map((x) => Number(x.price)), change: prev ? (last.price - prev.price) / prev.price : 0 }
  }).sort((a, b) => a.product_name.localeCompare(b.product_name))
}

export function PriceTable({ rows, compact }) {
  if (!rows) return <Loading />
  const list = rows.length && rows[0].values ? rows : summarizePrices(rows)
  if (!list.length) return <p className="empty">Aún no hay precios cargados.</p>
  const range = (p) => p.price_min != null && p.price_max != null && Number(p.price_min) !== Number(p.price_max)
  return (
    <div className="table-wrap">
      <table className="table prices">
        <thead><tr><th>Producto</th><th>Precio</th><th>Variación</th>{!compact && <th>Tendencia</th>}<th>Fuente</th><th>Fecha</th></tr></thead>
        <tbody>
          {list.map((p) => (
            <tr key={`${p.product_slug}${p.unit}${p.province}${p.market}${p.source}`}>
              <td className="pc-name"><Link className="pc-link" to={`/precios/${p.product_slug}`}><strong>{p.product_name}</strong></Link><br /><span className="muted">{[p.market || p.province, p.origin && `origen ${p.origin}`].filter(Boolean).join(' · ') || 'Nacional'}</span></td>
              <td className="num pc-price">{money(p.price)}<br /><span className="muted">por {p.unit}</span>{range(p) && <><br /><span className="muted small">{money(p.price_min)} – {money(p.price_max)}</span></>}</td>
              <td className={`num pc-chg ${p.change > 0 ? 'up' : p.change < 0 ? 'down' : ''}`}>{p.change > 0 ? '▲' : p.change < 0 ? '▼' : '='} {(Math.abs(p.change) * 100).toFixed(1)}%</td>
              {!compact && <td className="pc-spark"><Sparkline values={p.values} /></td>}
              <td className="pc-src">{p.source_url ? <a href={p.source_url} target="_blank" rel="noopener">{p.source}</a> : p.source}{p.is_reference && <><br /><span className="tag">Referencia</span></>}</td>
              <td className="muted pc-date">{p.date}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function AdSlot({ placement }) {
  const [ad, setAd] = useState(null)
  useEffect(() => { api.ads(placement).then((a) => setAd(a?.[0] || null)).catch(() => {}) }, [placement])
  if (!ad) return null
  if (!ad.image_url) return (
    <div className="adslot adslot--empty"><span className="muted">Publicidad</span><p>¿Quieres anunciar tu marca aquí? <a href={waLink(BRAND.whatsapp, 'Quiero anunciar en ' + BRAND.name)} target="_blank" rel="noopener">Escríbenos</a></p></div>
  )
  return (
    <a className="adslot" href={ad.link_url} target="_blank" rel="noopener sponsored">
      <span className="muted">Publicidad · {ad.advertiser}</span>
      <img src={ad.image_url} alt={ad.advertiser} />
    </a>
  )
}

export const Ago = ({ iso }) => <span className="muted">{timeAgo(iso)}</span>

export function Field({ label, children, hint }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small className="muted">{hint}</small>}</label>
}
