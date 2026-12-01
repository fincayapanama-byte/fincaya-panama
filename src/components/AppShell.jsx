// Estructura de la app de Android: barra superior (logo, buscador, avisos) y barra inferior de 5 botones.
// Solo se muestra en modo app (ver lib/appmode.js); la web no la usa.
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { BRAND } from '../lib/config'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Bell } from './Notify'
import { APP_MODE, IS_IOS, IS_STANDALONE } from '../lib/appmode'

const RKEY = 'fy_recent_searches'
const readRecent = () => { try { return JSON.parse(localStorage.getItem(RKEY) || '[]').slice(0, 6) } catch { return [] } }
const saveRecent = (q) => { try { const t = q.trim(); if (!t) return; localStorage.setItem(RKEY, JSON.stringify([t, ...readRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 6))) } catch { /* sin almacenamiento */ } }

const ROOTS = ['/', '/buscar', '/publicar', '/panel', '/panel/avisos', '/entrar']
const ico = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

export function AppBar() {
  const { user } = useAuth()
  const nav = useNavigate()
  const { pathname } = useLocation()
  const [q, setQ] = useState('')
  const isRoot = ROOTS.includes(pathname)
  const showSearch = pathname === '/' || pathname === '/buscar' || pathname.startsWith('/c/')
  const back = () => (window.history.length > 1 ? nav(-1) : nav('/'))
  const [focus, setFocus] = useState(false)
  const [recent, setRecent] = useState([])
  const [roots, setRoots] = useState([])
  useEffect(() => { api.categories().then((c) => setRoots((c || []).filter((x) => !x.parent_slug))).catch(() => {}) }, [])
  const run = (text) => { const t = (text ?? q).trim(); setFocus(false); if (t) saveRecent(t); setQ(t); nav(t ? `/buscar?q=${encodeURIComponent(t)}` : '/buscar') }
  const submit = (e) => { e.preventDefault(); run() }
  const clearRecent = () => { try { localStorage.removeItem(RKEY) } catch { /* nada */ } setRecent([]) }
  useEffect(() => { setFocus(false) }, [pathname])
  return (
    <header className="appbar">
      <div className="appbar__row">
        {!isRoot && (
          <button type="button" className="appbar__back" onClick={back} aria-label="Volver">
            <svg width="24" height="24" viewBox="0 0 24 24" {...ico} strokeWidth="2.2"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
        )}
        <Link to="/" className="appbar__brand" aria-label={`${BRAND.name}, inicio`}>
          <img src="/logo-blanco.svg" alt={BRAND.name} width="1280" height="512" />
        </Link>
        <span className="appbar__sp" />
        {user ? <Bell user={user} /> : <Link to="/entrar" className="appbar__login">Entrar</Link>}
      </div>
      {showSearch && (
        <form className="appbar__search" onSubmit={submit} role="search">
          <svg width="22" height="22" viewBox="0 0 24 24" {...ico} stroke="#0B5D3B" strokeWidth="2.2"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar anuncios" aria-label="Buscar" enterKeyHint="search"
            onFocus={() => { setRecent(readRecent()); setFocus(true) }} />
          <Link to="/buscar" className="appbar__prov">Todo Panamá</Link>
        </form>
      )}
      {showSearch && focus && (
        <>
          <button type="button" className="sugg__veil" aria-label="Cerrar sugerencias" onClick={() => setFocus(false)} />
          <div className="sugg" role="listbox">
            {recent.length > 0 && (
              <div className="sugg__sec">
                <p className="sugg__h">Búsquedas recientes <button type="button" onClick={clearRecent}>Borrar</button></p>
                {recent.map((r) => <button type="button" key={r} className="sugg__item" onClick={() => run(r)}>
                  <svg width="18" height="18" viewBox="0 0 24 24" {...ico}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>{r}</button>)}
              </div>
            )}
            <div className="sugg__sec">
              <p className="sugg__h">Categorías</p>
              <div className="sugg__chips">{roots.map((c) => <Link key={c.slug} to={`/c/${c.slug}`} className="sugg__chip">{c.name}</Link>)}</div>
            </div>
          </div>
        </>
      )}
    </header>
  )
}

// Arrastrar hacia abajo desde arriba para recargar
export function PullRefresh() {
  const [pull, setPull] = useState(0)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let y0 = null, d = 0
    const start = (e) => { y0 = window.scrollY <= 0 && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ? e.touches[0].clientY : null; d = 0 }
    const move = (e) => { if (y0 == null) return; d = Math.max(0, e.touches[0].clientY - y0); setPull(Math.min(d, 110) * 0.6) }
    const end = () => {
      if (y0 != null && d > 110) { setBusy(true); setPull(48); setTimeout(() => window.location.reload(), 250) } else setPull(0)
      y0 = null; d = 0
    }
    window.addEventListener('touchstart', start, { passive: true }); window.addEventListener('touchmove', move, { passive: true })
    window.addEventListener('touchend', end); window.addEventListener('touchcancel', end)
    return () => { window.removeEventListener('touchstart', start); window.removeEventListener('touchmove', move); window.removeEventListener('touchend', end); window.removeEventListener('touchcancel', end) }
  }, [])
  if (!pull && !busy) return null
  return <div className={`ptr ${busy ? 'is-busy' : ''}`} style={{ transform: `translate(-50%, ${pull}px)` }} aria-hidden="true"><span className="ptr__i" style={{ transform: `rotate(${pull * 4}deg)` }}>↻</span></div>
}

// Guía para instalar la app en iPhone (solo en Safari, fuera de la app instalada)
export function InstallHint() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    let dismissed = false
    try { dismissed = localStorage.getItem('fy_ios_hint') === '1' } catch { /* nada */ }
    if (IS_IOS && !IS_STANDALONE && !APP_MODE && !dismissed && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS/.test(navigator.userAgent)) {
      const t = setTimeout(() => setShow(true), 4000)
      return () => clearTimeout(t)
    }
    return undefined
  }, [])
  if (!show) return null
  const close = () => { setShow(false); try { localStorage.setItem('fy_ios_hint', '1') } catch { /* nada */ } }
  return (
    <div className="iosHint" role="dialog" aria-label="Instalar FincaYa en tu iPhone">
      <img src="/icon-192.png" width="48" height="48" alt="" />
      <div className="iosHint__t">
        <strong>Instala FincaYa en tu iPhone</strong>
        <span>Toca <b>Compartir</b> <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8" /></svg> y luego <b>Añadir a pantalla de inicio</b>.</span>
      </div>
      <button type="button" onClick={close} aria-label="Cerrar">×</button>
    </div>
  )
}

// Aviso cuando no hay internet
export function OfflineBar() {
  const [off, setOff] = useState(typeof navigator !== 'undefined' && navigator.onLine === false)
  useEffect(() => {
    const on = () => setOff(false), no = () => setOff(true)
    window.addEventListener('online', on); window.addEventListener('offline', no)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', no) }
  }, [])
  if (!off) return null
  return <div className="offbar" role="status">Sin conexión a internet. Reintentaremos cuando vuelva.</div>
}

export function TabBar() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!user) { setN(0); return }
    let alive = true
    const tick = () => api.unreadCount(user).then((c) => alive && setN(c)).catch(() => {})
    tick(); const t = setInterval(tick, 60000)
    return () => { alive = false; clearInterval(t) }
  }, [user?.id, pathname])
  const on = {
    home: pathname === '/',
    explore: ['/buscar', '/c', '/fincas', '/finca', '/mapa', '/precios', '/anuncio'].some((p) => pathname === p || pathname.startsWith(`${p}/`)),
    publish: pathname === '/publicar',
    alerts: pathname === '/panel/avisos',
    account: (pathname.startsWith('/panel') && pathname !== '/panel/avisos') || pathname.startsWith('/admin') || pathname === '/entrar',
  }
  return (
    <nav className="tabbar" aria-label="Navegación principal">
      <Link to="/" className={on.home ? 'is-on' : ''} aria-current={on.home ? 'page' : undefined}>
        <svg width="26" height="26" viewBox="0 0 24 24" {...ico}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h5v-6h4v6h5V10" /></svg>Inicio
      </Link>
      <Link to="/buscar" className={on.explore ? 'is-on' : ''} aria-current={on.explore ? 'page' : undefined}>
        <svg width="26" height="26" viewBox="0 0 24 24" {...ico}><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg>Explorar
      </Link>
      <Link to="/publicar" className={`tabbar__plus ${on.publish ? 'is-on' : ''}`} aria-label="Publicar anuncio" aria-current={on.publish ? 'page' : undefined}>
        <span><svg width="28" height="28" viewBox="0 0 24 24" {...ico} strokeWidth="2.6"><path d="M12 5v14M5 12h14" /></svg></span>Publicar
      </Link>
      <Link to="/panel/avisos" className={on.alerts ? 'is-on' : ''} aria-current={on.alerts ? 'page' : undefined}>
        <svg width="26" height="26" viewBox="0 0 24 24" {...ico}><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>Avisos
        {n > 0 && <span className="tabbar__n">{n > 9 ? '9+' : n}</span>}
      </Link>
      <Link to="/panel" className={on.account ? 'is-on' : ''} aria-current={on.account ? 'page' : undefined}>
        <svg width="26" height="26" viewBox="0 0 24 24" {...ico}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>Mi cuenta
      </Link>
    </nav>
  )
}
