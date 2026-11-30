// Estructura de la app de Android: barra superior (logo, buscador, avisos) y barra inferior de 5 botones.
// Solo se muestra en modo app (ver lib/appmode.js); la web no la usa.
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { BRAND } from '../lib/config'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Bell } from './Notify'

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
  const submit = (e) => { e.preventDefault(); nav(`/buscar?q=${encodeURIComponent(q)}`) }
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
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar anuncios" aria-label="Buscar" enterKeyHint="search" />
          <Link to="/buscar" className="appbar__prov">Todo Panamá</Link>
        </form>
      )}
    </header>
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
    account: (pathname.startsWith('/panel') && pathname !== '/panel/avisos') || pathname === '/entrar',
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
