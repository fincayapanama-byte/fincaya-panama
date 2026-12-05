import { useState } from 'react'
import { BRAND } from '../../lib/config'
import { composeBrandImage, composePricesImage, composeTrendImage } from '../../lib/brandImage'
import { weeklyChanges, monthlyTrends, fechaLarga, fechaCorta } from '../../lib/priceStats'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { APP_MODE } from '../../lib/appmode'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { NotifyCard } from '../../components/Notify'
import SectionNav from '../../components/SectionNav'
import { useAsync } from '../../lib/useAsync'
import { AD_PLACEMENTS, PROVINCES, UNITS, money } from '../../lib/config'
import { Ago, Field, Loading, Seo } from '../../components/ui'

const ADMIN_ITEMS = [
  { to: '/admin/anuncios', label: 'Anuncios', d: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01' },
  { to: '/admin/usuarios', label: 'Usuarios', d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8' },
  { to: '/admin/fincas', label: 'Fincas', d: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6' },
  { to: '/admin/precios', label: 'Precios', d: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  { to: '/admin/marca', label: 'Publicar en redes', d: 'M22 2L11 13M22 2l-7 20-4-9-9-4z' },
  { to: '/admin/redes', label: 'Cola de anuncios', d: 'M12 8v4l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z' },
  { to: '/admin/comentarios', label: 'Comentarios', d: 'M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.7-5.2A8.5 8.5 0 1 1 21 12z' },
  { to: '/admin/publicidad', label: 'Publicidad', d: 'M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1zM16 8a5 5 0 0 1 0 8' },
  { to: '/admin/reportes', label: 'Reportes', d: 'M4 22V4M4 4h13l-2 4 2 4H4' },
]

export default function Admin() {
  const { user, loading } = useAuth()
  const { pathname } = useLocation()
  if (loading) return <div className="wrap section"><Loading /></div>
  if (!user) return <Navigate to="/entrar" replace />
  if (user.role !== 'admin') return <div className="wrap section narrow"><h1 className="h1">Sin acceso</h1><p>Esta sección es solo para administradores.</p></div>
  const here = ADMIN_ITEMS.find((i) => pathname.startsWith(i.to))
  return (
    <div className={`wrap section ${APP_MODE ? 'adm' : ''}`}>
      <Seo title="Administración" />
      <div className="panel-head app-hide"><h1 className="h1">Administración</h1><button className="btn btn--ghost btn--sm" onClick={() => api.signOut()}>Salir</button></div>
      <div className="app-hide"><SectionNav label="Administración" items={[{ to: '/admin', label: 'Resumen', end: true }, ...ADMIN_ITEMS.map(({ to, label }) => ({ to, label }))]} /></div>
      {APP_MODE && here && <h1 className="adm__h">{here.label}</h1>}
      <Routes>
        <Route index element={<Overview />} />
        <Route path="anuncios" element={<Listings />} />
        <Route path="usuarios" element={<Users />} />
        <Route path="fincas" element={<Farms />} />
        <Route path="precios" element={<Prices />} />
        <Route path="marca" element={<BrandPosts />} />
        <Route path="redes" element={<Social />} />
        <Route path="comentarios" element={<Comments />} />
        <Route path="publicidad" element={<Ads />} />
        <Route path="reportes" element={<Reports />} />
      </Routes>
    </div>
  )
}

// Menú de secciones del panel de administración (solo en la app)
function AdminMenu() {
  return (
    <div className="acct__menu adm__menu">
      {ADMIN_ITEMS.map((i) => (
        <Link key={i.to} to={i.to} className="acct__item">
          <span className="acct__ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={i.d} /></svg></span>
          <span className="acct__lbl">{i.label}</span><span className="acct__go" aria-hidden="true">›</span>
        </Link>
      ))}
    </div>
  )
}

function AdminAlerts() {
  const { data, reload } = useAsync(() => api.admin.notifySettings(), [])
  const [busy, setBusy] = useState('')
  const [open, setOpen] = useState(false)
  if (!data?.length) return null
  const toggle = async (s) => {
    setBusy(s.key)
    try { await api.admin.setNotifySetting(s.key, !s.enabled); await reload() } finally { setBusy('') }
  }
  if (APP_MODE) {
    const on = data.filter((x) => x.enabled).length
    return (
      <>
        <button type="button" className="admrow" onClick={() => setOpen(true)}>
          <span className="admrow__i">🔔</span><span className="admrow__t"><b>Avisos que recibo</b><small>{on} de {data.length} activados</small></span><span className="admrow__go">Ajustar ›</span>
        </button>
        {open && (
          <div className="sheet" role="dialog" aria-label="Avisos que recibo">
            <button type="button" className="sheet__veil" aria-label="Cerrar" onClick={() => setOpen(false)} />
            <div className="sheet__box admsheet">
              <span className="sheet__grab" />
              <h3 className="sheet__t">Avisos que recibo</h3>
              <p className="sheet__s" style={{ whiteSpace: 'normal' }}>Aplica a todos los administradores.</p>
              <div className="admsheet__list">
                {data.map((x) => (
                  <label key={x.key} className="swrow">
                    <span><b>{x.label}</b>{x.description && <small>{x.description}</small>}</span>
                    <input type="checkbox" className="swi" checked={x.enabled} disabled={busy === x.key} onChange={() => toggle(x)} />
                  </label>
                ))}
              </div>
              <button type="button" className="btn btn--fill sheet__close" onClick={() => setOpen(false)}>Listo</button>
            </div>
          </div>
        )}
      </>
    )
  }
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h2 className="h2">Qué avisos quiero recibir</h2>
      <p className="muted small">Activa o desactiva cada aviso. Aplica a todos los administradores.</p>
      {data.map((s) => (
        <label key={s.key} className="check" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '10px 0' }}>
          <input type="checkbox" checked={s.enabled} disabled={busy === s.key} onChange={() => toggle(s)} />
          <span><strong>{s.label}</strong>{s.description && <><br /><span className="muted small">{s.description}</span></>}</span>
        </label>
      ))}
    </div>
  )
}

function Overview() {
  const { user } = useAuth()
  const { data: s } = useAsync(() => api.admin.stats(), [])
  if (!s) return <Loading />
  const K = ({ label, value, to, warn }) => (
    <Link to={to || '#'} className={`kpi ${warn ? 'kpi--warn' : ''}`}><span>{label}</span><strong>{value}</strong></Link>
  )
  if (APP_MODE) {
    const todo = [
      { n: s.pending, t: 'Anuncios por revisar', d: 'Pendientes de aprobación', to: '/admin/anuncios', ok: 'Nada pendiente ✓' },
      { n: s.unanswered, t: 'Comentarios sin responder', d: `${s.unanswered} de ${s.comments} · redes`, to: '/admin/comentarios', ok: 'Todo respondido ✓' },
      { n: s.reports, t: 'Reportes abiertos', d: 'Revisa y resuelve', to: '/admin/reportes', ok: 'Todo al día ✓' },
    ]
    const ks = [
      ['👥', s.users, 'Usuarios', '/admin/usuarios'], ['🌾', `${s.farms} (${s.verified})`, 'Fincas verif.', '/admin/fincas'],
      ['📢', s.approved, 'Publicados', '/admin/anuncios'], ['👁', s.views, 'Visitas'], ['💬', s.contacts, 'WhatsApp'], ['📣', s.posts, 'Posts en redes', '/admin/redes'],
    ]
    return (
      <>
        <NotifyCard user={user} admin />
        <div className="admsec">Por atender</div>
        <div className="admtodo">
          {todo.map((x) => (
            <Link key={x.t} to={x.to} className={`admtodo__r ${x.n > 0 ? 'is-warn' : ''}`}>
              <span className="admtodo__n">{x.n}</span>
              <span className="admtodo__t"><b>{x.t}</b><small>{x.n > 0 ? x.d : x.ok}</small></span>
              <span className="admtodo__go" aria-hidden="true">›</span>
            </Link>
          ))}
        </div>
        <div className="admsec">Resumen</div>
        <div className="admks">
          {ks.map(([ic, v, l, to]) => {
            const C = to ? Link : 'div'
            return <C key={l} {...(to ? { to } : {})} className="admks__c"><i>{ic}</i><strong>{v}</strong><small>{l}</small></C>
          })}
        </div>
        <AdminAlerts />
        <AdminMenu />
        <p className="muted small">Contactos = clics en WhatsApp o Llamar desde un anuncio.</p>
      </>
    )
  }
  return (
    <>
      <NotifyCard user={user} admin />
      <AdminAlerts />
      <div className="kpis kpis--4">
        <K label="Usuarios" value={s.users} to="/admin/usuarios" />
        <K label="Fincas (verificadas)" value={`${s.farms} (${s.verified})`} to="/admin/fincas" />
        <K label="Anuncios publicados" value={s.approved} to="/admin/anuncios" />
        <K label="Pendientes de revisión" value={s.pending} to="/admin/anuncios" warn={s.pending > 0} />
        <K label="Visitas a anuncios" value={s.views} />
        <K label="Contactos por WhatsApp" value={s.contacts} />
        <K label="Posts en redes" value={s.posts} to="/admin/redes" />
        <K label="Comentarios sin responder" value={`${s.unanswered} de ${s.comments}`} to="/admin/comentarios" warn={s.unanswered > 0} />
        <K label="Reportes abiertos" value={s.reports} to="/admin/reportes" warn={s.reports > 0} />
      </div>
      {APP_MODE && <AdminMenu />}
      <p className="muted small">Contactos = clics en WhatsApp o Llamar desde un anuncio. Es la métrica que demuestra al productor que la plataforma le trae clientes.</p>
    </>
  )
}

const ST = ['pendiente', 'aprobado', 'rechazado', 'vendido', 'vencido']
// Prepara la imagen con el marco de FincaYa para redes. Si no se puede, avisa en vez de publicar la foto sin marco.
async function socialImageFor(user, l) {
  if (!l.images?.[0]) return undefined
  try { return await api.uploadImage(user, await composeBrandImage(l.images[0])) }
  catch (e) {
    if (confirm(`No se pudo poner el marco a la foto (${e.message || e}). ¿Publicar en redes con la foto original sin marco?`)) return undefined
    throw new Error('Publicación cancelada')
  }
}

function Listings() {
  const { user } = useAuth()
  const [status, setStatus] = useState('pendiente')
  const [busyId, setBusyId] = useState(null)
  const { data, reload } = useAsync(() => api.admin.listings(status), [status])
  const act = async (l, patch) => {
    if (busyId) return
    setBusyId(l.id)
    try {
      if (patch.status === 'aprobado') await api.admin.repairListingImages(user, l).then((r) => { if (r.fixed) l = { ...l, images: r.images } })
      if (patch.status === 'aprobado' && !l.images?.length) { alert('Este anuncio no tiene foto, así que no se puede publicar en Facebook e Instagram. Recházalo pidiendo una foto, o pídele al productor que lo edite.'); return }
      const socialImage = patch.status === 'aprobado' ? await socialImageFor(user, l) : undefined
      await api.admin.setListing(l.id, patch, { socialImage }); reload()
    } catch (e) { alert(e.message || String(e)) } finally { setBusyId(null) }
  }
  // Repara fotos HEIC y, si se pide, vuelve a publicar en redes con el marco
  const repair = async (l) => {
    if (busyId) return
    setBusyId(l.id)
    try {
      const r = await api.admin.repairListingImages(user, l)
      alert(r.fixed ? `✅ ${r.fixed} foto(s) convertidas a JPG.` : 'Las fotos de este anuncio ya están bien.')
      if (l.status === 'aprobado' && confirm('¿Volver a publicar este anuncio en Facebook e Instagram con el marco de FincaYa?\n\nAntes borra a mano la publicación anterior en Facebook e Instagram para que no quede repetida.')) {
        await api.admin.resetSocial(l.id)
        await api.admin.publishNow(l.id, await socialImageFor(user, { ...l, images: r.images }))
        alert('Publicado de nuevo. Revisa el resultado en Admin → Redes.')
      }
      reload()
    } catch (e) { alert(e.message || String(e)) } finally { setBusyId(null) }
  }
  return (
    <>
      <div className="chips">{ST.map((s) => <button key={s} className={`chip ${status === s ? 'is-on' : ''}`} onClick={() => setStatus(s)}>{s}</button>)}</div>
      {!data ? <Loading /> : !data.length ? <p className="empty">No hay anuncios en "{status}".</p> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th></th><th>Anuncio</th><th>Finca</th><th>Precio</th><th>Métricas</th><th>Acciones</th></tr></thead>
          <tbody>{data.map((l) => (
            <tr key={l.id}>
              <td><div className="mini" style={l.images?.[0] ? { backgroundImage: `url(${l.images[0]})` } : undefined} /></td>
              <td><Link to={`/anuncio/${l.slug}`}>{l.title}</Link><br /><span className="muted small">{l.category?.name} · {l.province} · <Ago iso={l.created_at} /></span><br /><span className="muted small clamp">{l.description}</span></td>
              <td>{l.farm?.name}{l.farm?.verified ? ' ✔' : ''}</td>
              <td className="num">{money(l.price)}<br /><span className="muted">/{l.unit}</span></td>
              <td className="num small">{l.views} visitas<br />{l.contacts} contactos</td>
              <td className="actions">
                {l.status !== 'aprobado' && <button className="btn btn--fill btn--xs" disabled={!!busyId} onClick={() => act(l, { status: 'aprobado', reject_reason: null })}>{busyId === l.id ? 'Publicando… (hasta 30 s)' : 'Aprobar y publicar'}</button>}
                {l.status !== 'rechazado' && <button className="btn btn--ghost btn--xs" disabled={!!busyId} onClick={() => { const r = prompt('Motivo del rechazo (lo verá el productor):'); if (r) act(l, { status: 'rechazado', reject_reason: r }) }}>Rechazar</button>}
                <button className="btn btn--ghost btn--xs" disabled={!!busyId} onClick={() => act(l, { featured: !l.featured })}>{l.featured ? 'Quitar destacado' : 'Destacar'}</button>
                <button className="btn btn--ghost btn--xs" disabled={!!busyId} onClick={() => repair(l)} title="Convierte fotos HEIC a JPG y permite volver a publicar en redes">Reparar fotos / republicar</button>
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  )
}

function Users() {
  const { data, reload } = useAsync(() => api.admin.users(), [])
  if (!data) return <Loading />
  return (
    <div className="table-wrap"><table className="table">
      <thead><tr><th>Usuario</th><th>Rol</th><th>Alta</th><th>Acciones</th></tr></thead>
      <tbody>{data.map((u) => (
        <tr key={u.id}>
          <td><strong>{u.full_name || '—'}</strong><br /><span className="muted small">{u.email || u.id} {u.whatsapp ? `· ${u.whatsapp}` : ''}</span></td>
          <td><select value={u.role} onChange={(e) => api.admin.setUser(u.id, { role: e.target.value }).then(reload)}><option>productor</option><option>admin</option></select></td>
          <td><Ago iso={u.created_at} /></td>
          <td><button className={`btn btn--xs ${u.blocked ? 'btn--fill' : 'btn--ghost'}`} onClick={() => api.admin.setUser(u.id, { blocked: !u.blocked }).then(reload)}>{u.blocked ? 'Desbloquear' : 'Bloquear'}</button></td>
        </tr>
      ))}</tbody>
    </table></div>
  )
}

function Farms() {
  const { data, reload } = useAsync(() => api.admin.farms(), [])
  const [target, setTarget] = useState(null)
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const del = (f) => { setTarget(f); setWord(''); setErr('') }
  const confirmDel = async () => {
    if (word.trim().toUpperCase() !== 'BORRAR' || busy) return
    setBusy(true); setErr('')
    try { await api.admin.deleteFarm(target.id); setTarget(null); reload() } catch (e) { setErr(e.message || String(e)) } finally { setBusy(false) }
  }
  if (!data) return <Loading />
  return (
    <>
    {target && (
      <div className="sheet" role="dialog" aria-label="Borrar finca">
        <button type="button" className="sheet__veil" aria-label="Cerrar" onClick={() => setTarget(null)} />
        <div className="sheet__box">
          <span className="sheet__grab" />
          <h3 className="sheet__t">¿Borrar «{target.name}»?</h3>
          <p style={{ fontSize: 15, lineHeight: 1.45 }}>Se borran también todos sus anuncios, comentarios y favoritos. No se puede deshacer.</p>
          <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="Escribe BORRAR para confirmar" autoCapitalize="characters" style={{ width: '100%', minHeight: 48, fontSize: 16, padding: '0 12px', borderRadius: 12, border: '1.5px solid #CFD8CD' }} />
          {err && <p className="notice" style={{ marginTop: 10 }}>{err}</p>}
          <button type="button" className="btn btn--fill sheet__close" style={{ background: '#B3261E', borderColor: '#B3261E' }} disabled={busy || word.trim().toUpperCase() !== 'BORRAR'} onClick={confirmDel}>{busy ? 'Borrando…' : 'Borrar finca'}</button>
          <button type="button" className="btn btn--ghost sheet__close" onClick={() => setTarget(null)}>Cancelar</button>
        </div>
      </div>
    )}
    <div className="table-wrap"><table className="table">
      <thead><tr><th>Finca</th><th>Ubicación</th><th>Contacto</th><th>Verificación</th><th></th></tr></thead>
      <tbody>{data.map((f) => (
        <tr key={f.id}>
          <td><Link to={`/finca/${f.slug}`}>{f.name}</Link></td>
          <td>{[f.district, f.province].filter(Boolean).join(', ')}</td>
          <td className="small">{f.whatsapp}<br />{f.email}</td>
          <td><button className={`btn btn--xs ${f.verified ? 'btn--fill' : 'btn--ghost'}`} onClick={() => api.admin.setFarm(f.id, { verified: !f.verified }).then(reload)}>{f.verified ? '✔ Verificada' : 'Marcar verificada'}</button></td>
          <td><button className="btn btn--ghost btn--xs btn--danger" onClick={() => del(f)} title="Borrar finca y sus anuncios">Borrar</button></td>
        </tr>
      ))}</tbody>
    </table></div>
    </>
  )
}

function Prices() {
  const { data, reload } = useAsync(() => api.admin.prices(), [])
  const empty = { product_name: '', unit: 'libra', price: '', province: '', market: '', source: 'Reporte de productores', source_url: '', date: new Date().toISOString().slice(0, 10) }
  const [f, setF] = useState(empty)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const pending = (data || []).filter((p) => !p.approved)
  return (
    <>
      <ImaSync onDone={reload} />
      <div className="card form-card">
        <p className="filters__h">Cargar precio</p>
        <form className="form form--3" onSubmit={async (e) => {
          e.preventDefault()
          await api.admin.savePrice({ ...f, product_slug: f.product_name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-'), price: Number(f.price), province: f.province || null, is_reference: false })
          setF(empty); reload()
        }}>
          <Field label="Producto"><input required value={f.product_name} onChange={set('product_name')} /></Field>
          <Field label="Precio B/."><input required type="number" step="0.01" value={f.price} onChange={set('price')} /></Field>
          <Field label="Unidad"><select value={f.unit} onChange={set('unit')}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field>
          <Field label="Provincia"><select value={f.province} onChange={set('province')}><option value="">Nacional</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Mercado / lugar"><input value={f.market} onChange={set('market')} /></Field>
          <Field label="Fuente"><select value={f.source} onChange={set('source')}><option>Reporte de productores</option><option>INEC</option><option>Acodeco</option><option>Subasta ganadera</option><option>MIDA</option></select></Field>
          <Field label="Enlace de la fuente"><input value={f.source_url} onChange={set('source_url')} placeholder="https://" /></Field>
          <Field label="Fecha"><input type="date" value={f.date} onChange={set('date')} /></Field>
          <div className="form__actions"><button className="btn btn--fill">Guardar precio</button></div>
        </form>
      </div>
      {pending.length > 0 && <>
        <h2 className="h2">Reportes de productores por aprobar ({pending.length})</h2>
        <PriceRows rows={pending} reload={reload} approve />
      </>}
      <h2 className="h2">Últimos precios</h2>
      {!data ? <Loading /> : <PriceRows rows={data.filter((p) => p.approved).slice(0, 60)} reload={reload} />}
    </>
  )
}
function ImaSync({ onDone }) {
  const log = useAsync(() => api.admin.syncLog(), [])
  const [days, setDays] = useState(2)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const run = async () => {
    setBusy(true); setMsg('')
    try {
      const r = await api.admin.syncIma(days)
      setMsg(r.ok ? `✅ ${r.upserted} precios actualizados (${r.days} días).` : `Error: ${r.error}`)
      log.reload(); onDone?.()
    } catch (e) { setMsg(`Error: ${e.message || e}`) } finally { setBusy(false) }
  }
  const last = log.data?.[0]
  return (
    <div className="card form-card">
      <p className="filters__h">Precios oficiales del IMA (SIPAN)</p>
      <p className="muted small">Se actualizan solos todos los días a las 7:15 a. m. y 12:15 p. m. (Merca Panamá, San Felipe, Marisco y mercados regionales cuando publican).
        {last && <> Última sincronización: <strong>{new Date(last.ran_at).toLocaleString('es-PA')}</strong> · {last.upserted} precios.</>}</p>
      <div className="toolbar">
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} disabled={busy}>
          <option value={2}>Hoy y ayer</option><option value={7}>Últimos 7 días</option><option value={30}>Últimos 30 días</option><option value={45}>Últimos 45 días (historial)</option>
        </select>
        <button className="btn btn--fill" onClick={run} disabled={busy}>{busy ? 'Sincronizando… (hasta 1 min)' : 'Sincronizar ahora'}</button>
      </div>
      {msg && <p className="notice">{msg}</p>}
    </div>
  )
}

const PriceRows = ({ rows, reload, approve }) => (
  <div className="table-wrap"><table className="table">
    <thead><tr><th>Fecha</th><th>Producto</th><th>Precio</th><th>Fuente</th><th></th></tr></thead>
    <tbody>{rows.map((p) => (
      <tr key={p.id}>
        <td className="muted">{p.date}</td>
        <td>{p.product_name}<br /><span className="muted small">{[p.province, p.market].filter(Boolean).join(' · ')}</span></td>
        <td className="num">{money(p.price)} / {p.unit}</td>
        <td>{p.source}{p.is_reference ? ' (ref.)' : ''}</td>
        <td className="actions">
          {approve && <button className="btn btn--fill btn--xs" onClick={() => api.admin.savePrice({ id: p.id, approved: true }).then(reload)}>Aprobar</button>}
          <button className="linkbtn down" onClick={() => api.admin.deletePrice(p.id).then(reload)}>Borrar</button>
        </td>
      </tr>
    ))}</tbody>
  </table></div>
)

function Social() {
  const { user } = useAuth()
  const [busyId, setBusyId] = useState(null)
  const { data, reload } = useAsync(() => api.admin.social(), [])
  const publishNow = async (p) => {
    if (busyId) return
    setBusyId(p.listing_id)
    try {
      const full = (await api.admin.listings('aprobado')).find((l) => l.id === p.listing_id)
      await api.admin.publishNow(p.listing_id, full ? await socialImageFor(user, full) : undefined); reload()
    } finally { setBusyId(null) }
  }
  if (!data) return <Loading />
  return (
    <>
      <p className="muted">Al aprobar un anuncio se crea la publicación en Facebook e Instagram de la plataforma. Mientras Meta aprueba los permisos, quedan "pendientes" y se publican con el botón.</p>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>Anuncio</th><th>Red</th><th>Estado</th><th></th></tr></thead>
        <tbody>{data.map((p) => (
          <tr key={p.id}>
            <td><Link to={`/anuncio/${p.listing?.slug}`}>{p.listing?.title}</Link><br /><Ago iso={p.created_at} /></td>
            <td><span className={`net net--${p.network}`}>{p.network}</span></td>
            <td><span className={`status status--${p.status === 'publicado' ? 'aprobado' : p.status === 'error' ? 'rechazado' : 'pendiente'}`}>{p.status}</span>{p.error && <><br /><span className="down small">{p.error}</span></>}</td>
            <td>{p.status !== 'publicado' ? <button className="btn btn--fill btn--xs" disabled={!!busyId} onClick={() => publishNow(p)}>{busyId === p.listing_id ? 'Publicando…' : 'Publicar ahora'}</button> : p.permalink && <a href={p.permalink} target="_blank" rel="noopener">Ver post</a>}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </>
  )
}

const SITE = BRAND.url
const TEMPLATES = [
  { name: 'Bienvenida', text: `🌾 ¡Bienvenidos a FincaYa Panamá!

El nuevo punto de encuentro del agro panameño: compra, vende y conecta con productores de todo el país.

🐄 Ganadería · 🐖 Porcicultura · 🐓 Avicultura · 🌱 Agricultura · 🚜 Maquinaria · 🩺 Servicios

Busca por provincia y contacta directo al productor por WhatsApp, sin intermediarios.

👉 ${SITE}

#FincaYaPanamá #AgroPanamá #ProductoresPanameños #DirectorioAgropecuario` },
  { name: 'Convocatoria de productores', text: `📢 ¿Tienes una finca o produces en el campo panameño?

Publica tu anuncio en FincaYa Panamá y conecta con compradores de todo el país.

✅ Gratis durante el lanzamiento
✅ Tu perfil de finca con fotos, ubicación y WhatsApp
✅ Tus anuncios también se comparten en nuestras redes

Regístrate en 5 minutos 👉 ${SITE}/publicar

#FincaYaPanamá #ProductoresPanameños #AgroPanamá` },
  { name: 'Cómo publicar', text: `📲 Publicar en FincaYa Panamá es así de fácil:

1️⃣ Crea tu cuenta con tu correo y WhatsApp
2️⃣ Registra tu finca o negocio
3️⃣ Sube fotos reales, precio y cantidad
4️⃣ Recibe a los compradores directo en tu WhatsApp

Revisamos cada anuncio para que la plataforma sea confiable.

👉 ${SITE}/publicar

#FincaYaPanamá #AgroPanamá` },
  { name: 'Compra segura', text: `🛡️ Consejos para comprar seguro en el agro:

• Visita la finca o pide videollamada antes de pagar
• No envíes adelantos a quien no conoces
• Pide registro de vacunas y guía de movilización
• Compara con los precios de referencia en ${SITE}/precios

¿Ves algo sospechoso? Usa «Reportar anuncio».

#FincaYaPanamá #CompraSegura #AgroPanamá` },
]

function BrandPosts() {
  const { user } = useAuth()
  const hist = useAsync(() => api.admin.brandPosts(), [])
  const [text, setText] = useState(TEMPLATES[0].text)
  const [img, setImg] = useState('')
  const [useFrame, setUseFrame] = useState(true)
  const [nets, setNets] = useState({ facebook: true, instagram: true })
  const [busy, setBusy] = useState(false)
  const [up, setUp] = useState(false)
  const [res, setRes] = useState(null)
  const networks = Object.keys(nets).filter((k) => nets[k])
  const upload = async (e) => {
    const f = e.target.files?.[0]; if (!f) return
    setUp(true)
    try { setImg(await api.uploadImage(user, useFrame ? await composeBrandImage(f) : f)) }
    catch (err) { alert(err.message || 'No se pudo preparar la imagen') }
    finally { setUp(false); e.target.value = '' }
  }
  const [mk, setMk] = useState('')
  const [edit, setEdit] = useState(false)
  const [tip, setTip] = useState(false)
  // Historial de Merca Panamá; si faltan semanas, lo completa desde el IMA (solo admin)
  const history = async () => {
    let rows = await api.priceHistory({ market: 'Merca Panamá', days: 35 })
    const first = rows[0]?.date, last = rows[rows.length - 1]?.date
    if (!rows.length || (Date.parse(last) - Date.parse(first)) / 864e5 < 25) {
      await api.admin.syncIma(35)
      rows = await api.priceHistory({ market: 'Merca Panamá', days: 35 })
    }
    if (!rows.length) throw new Error('Aún no hay precios del IMA. Sincroniza en Admin → Precios.')
    return rows
  }
  const line = (p) => `• ${p.product_name}: B/. ${Number(p.price).toFixed(2)} / ${p.unit} (${p.change > 0 ? '▲' : '▼'} ${(Math.abs(p.change) * 100).toFixed(1)}%)`
  // Publicación de precios: hoy contra hace una semana (solo variaciones de 3 % o más)
  const makeWeekly = async () => {
    setMk('week')
    try {
      const w = weeklyChanges(await history())
      if (!w.total) throw new Error('No hay precios de hace una semana para comparar. Sincroniza 30 días en Admin → Precios.')
      const pick = [...w.ups.slice(0, 4), ...w.downs.slice(0, 4)]
      for (const s of w.stable) if (pick.length < 8) pick.push(s)
      const y = w.day.slice(0, 4)
      const file = await composePricesImage(pick, { title: 'Precios de la semana', subtitle: `Merca Panamá · ${fechaCorta(w.prevDate)} → ${fechaLarga(w.day)} de ${y}`, note: 'Variación vs. hace 7 días', file: 'precios-semana.jpg' })
      setImg(await api.uploadImage(user, file))
      setText([
        `📊 Así se movieron los precios esta semana en Merca Panamá (${fechaCorta(w.prevDate)} → ${fechaLarga(w.day)})`,
        w.ups.length ? `\n🔺 Subieron:\n${w.ups.slice(0, 5).map(line).join('\n')}` : '',
        w.downs.length ? `\n🔻 Bajaron:\n${w.downs.slice(0, 5).map(line).join('\n')}` : '',
        !w.ups.length && !w.downs.length ? '\n✅ Semana estable: ningún producto varió más de 3 %.' : '',
        `\n👉 Los ${w.total} precios con su historial: ${BRAND.url}/precios`,
        `📲 ¿Produces? Publica gratis en ${BRAND.url}/publicar`,
        `\nFuente: IMA (Instituto de Mercadeo Agropecuario). Comparación con el precio de hace 7 días.`,
        `#PreciosDeLaSemana #MercaPanamá #AgroPanamá #FincaYaPanamá #ProductoresPanameños #Panamá`,
      ].filter(Boolean).join('\n'))
    } catch (err) { alert(err.message || String(err)) } finally { setMk('') }
  }
  // Publicación de tendencia: los 6 productos que más se movieron en 30 días, con su gráfico
  const makeTrend = async () => {
    setMk('month')
    try {
      const m = monthlyTrends(await history())
      if (m.series.length < 2) throw new Error('No hay suficiente historial del mes. Sincroniza 45 días en Admin → Precios.')
      const file = await composeTrendImage(m.series, { title: 'Tendencia del mes', subtitle: `Merca Panamá · ${fechaCorta(m.from)} → ${fechaLarga(m.day)}` })
      setImg(await api.uploadImage(user, file))
      const tl = (s) => `• ${s.product_name}: B/. ${s.first.toFixed(2)} → B/. ${s.last.toFixed(2)} / ${s.unit} (${s.change > 0 ? '▲' : s.change < 0 ? '▼' : '='} ${(Math.abs(s.change) * 100).toFixed(0)}%)`
      setText([
        `📈 Tendencia del mes en Merca Panamá: los productos que más se movieron en los últimos 30 días`,
        `\n${m.series.map(tl).join('\n')}`,
        `\n💡 Planifica tu siembra y tu venta con datos: el historial completo de cada producto está en ${BRAND.url}/precios`,
        `📲 Vende directo, sin intermediarios. Publica gratis en ${BRAND.url}/publicar`,
        `\nFuente: IMA (Instituto de Mercadeo Agropecuario).`,
        `#TendenciaDePrecios #MercaPanamá #AgroPanamá #FincaYaPanamá #ProductoresPanameños #Panamá`,
      ].join('\n'))
    } catch (err) { alert(err.message || String(err)) } finally { setMk('') }
  }
  const publish = async () => {
    if (busy || !confirm(`Se publicará ahora en: ${networks.join(' y ')}. ¿Continuar?`)) return
    setBusy(true); setRes(null)
    try { setRes((await api.admin.publishBrand({ message: text, image_url: img || null, networks })).results) ; hist.reload() }
    catch (err) { setRes({ error: err.message || String(err) }) } finally { setBusy(false) }
  }
  if (APP_MODE) {
    return (
      <div className="bpa">
        <div className="bpa__tiles">
          <button type="button" className="bpa__tile" onClick={makeWeekly} disabled={!!mk}><span>📊 Precios de la semana</span><small>{mk === 'week' ? 'Armando…' : 'Arma imagen y texto'}</small></button>
          <button type="button" className="bpa__tile" onClick={makeTrend} disabled={!!mk}><span>📈 Tendencia del mes</span><small>{mk === 'month' ? 'Armando…' : 'Con gráfico'}</small></button>
        </div>
        <div className="chips">
          {TEMPLATES.map((t) => <button key={t.name} type="button" className={`chip ${text === t.text ? 'is-on' : ''}`} onClick={() => setText(t.text)}>{t.name}</button>)}
          <button type="button" className="chip" onClick={() => setTip(true)}>? Consejos</button>
        </div>
        <div className="bpa__card bpa__img">
          <label className="bpa__thumb">
            {img ? <img src={img} alt="" /> : <span>＋ Foto</span>}
            <input type="file" accept="image/*" onChange={upload} disabled={up} hidden />
          </label>
          <div><b>1 · Imagen</b><small>{up ? 'Subiendo…' : 'Con el marco de FincaYa queda cuadrada 1080×1080.'}</small>
            <label className="bpa__chk"><input type="checkbox" checked={useFrame} onChange={(e) => setUseFrame(e.target.checked)} /> Usar marco FincaYa</label></div>
        </div>
        <div className="bpa__card">
          <div className="bpa__hd"><b>2 · Texto</b><small>{text.length}/2200</small></div>
          <p className="bpa__txt">{text}</p>
          <button type="button" className="bpa__link" onClick={() => setEdit(true)}>Editar texto ›</button>
        </div>
        <div className="bpa__hd" style={{ margin: '4px 2px 6px' }}><b>3 · Dónde publicar</b></div>
        <div className="bpa__nets">
          {['facebook', 'instagram'].map((n) => (
            <button key={n} type="button" className={nets[n] ? 'is-on' : ''} onClick={() => setNets({ ...nets, [n]: !nets[n] })}>{n === 'facebook' ? 'Facebook' : 'Instagram'}{nets[n] ? ' ✓' : ''}</button>
          ))}
        </div>
        {res && <div className="notice">{Object.entries(res).map(([k, v]) => <p key={k} style={{ margin: 0 }}><strong>{k}:</strong> {String(v)}</p>)}</div>}
        <h2 className="h2" style={{ marginTop: 18 }}>Historial</h2>
        {!hist.data ? <Loading /> : !hist.data.length ? <p className="empty">Aún no hay publicaciones de marca.</p> : (
          <div className="table-wrap"><table className="table">
            <tbody>{hist.data.map((b) => (
              <tr key={b.id}>
                <td><span className="clamp">{b.message}</span><br /><Ago iso={b.created_at} /></td>
                <td>{(b.networks || []).map((n) => <span key={n} className={`net net--${n}`} style={{ marginRight: 4 }}>{n}</span>)}</td>
                <td className="small">{Object.entries(b.results || {}).map(([k, v]) => <div key={k}>{k}: {String(v).startsWith('publicado') ? '✅ ' : '⚠️ '}{String(v).replace(/^publicado ?/, '')}</div>)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <div className="bpa__bar"><button type="button" className="btn btn--fill" disabled={busy || up || !text.trim() || !networks.length} onClick={publish}>{busy ? 'Publicando…' : up ? 'Subiendo imagen…' : 'Publicar ahora'}</button></div>
        {edit && (
          <div className="sheet" role="dialog" aria-label="Editar texto">
            <button type="button" className="sheet__veil" aria-label="Cerrar" onClick={() => setEdit(false)} />
            <div className="sheet__box bpa__edit">
              <span className="sheet__grab" />
              <div className="bpa__hd"><h3 className="sheet__t">Editar texto</h3><small>{text.length}/2200</small></div>
              <textarea value={text} maxLength={2200} onChange={(e) => setText(e.target.value)} />
              <button type="button" className="btn btn--fill sheet__close" onClick={() => setEdit(false)}>Listo</button>
            </div>
          </div>
        )}
        {tip && (
          <div className="sheet" role="dialog" aria-label="Consejos">
            <button type="button" className="sheet__veil" aria-label="Cerrar" onClick={() => setTip(false)} />
            <div className="sheet__box">
              <span className="sheet__grab" />
              <h3 className="sheet__t">Consejos</h3>
              <p style={{ fontSize: 15, lineHeight: 1.5 }}>«Precios de la semana» compara hoy contra hace 7 días (solo cambios de 3 % o más); ideal lunes y jueves.</p>
              <p style={{ fontSize: 15, lineHeight: 1.5 }}>«Tendencia del mes» muestra con gráfico los 6 productos que más se movieron en 30 días; ideal una vez por semana.</p>
              <p style={{ fontSize: 15, lineHeight: 1.5 }}>Instagram requiere imagen (se convierte a JPG; ideal 1080×1350).</p>
              <button type="button" className="btn btn--fill sheet__close" onClick={() => setTip(false)}>Entendido</button>
            </div>
          </div>
        )}
      </div>
    )
  }
  return (
    <>
      <p className="muted">Publica en el Facebook e Instagram de {BRAND.name}: bienvenidas, convocatorias, consejos. Instagram requiere imagen (se convierte a JPG automáticamente; ideal 1080×1350).</p>
      <div className="chips">
        <button className="chip is-on" onClick={makeWeekly} disabled={!!mk}>{mk === 'week' ? 'Armando…' : '📊 Precios de la semana'}</button>
        <button className="chip is-on" onClick={makeTrend} disabled={!!mk}>{mk === 'month' ? 'Armando…' : '📈 Tendencia del mes'}</button>
        {TEMPLATES.map((t) => <button key={t.name} className="chip" onClick={() => setText(t.text)}>{t.name}</button>)}
      </div>
      <p className="muted small">Consejo: «Precios de la semana» compara hoy contra hace 7 días (solo cambios de 3 % o más); ideal lunes y jueves. «Tendencia del mes» muestra con gráfico los 6 productos que más se movieron en 30 días; ideal una vez por semana.</p>
      <div className="brand-grid">
        <div className="card form-card form">
          <Field label={`Texto (${text.length}/2200)`}><textarea rows="14" maxLength={2200} value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <label className="check"><input type="checkbox" checked={useFrame} onChange={(e) => setUseFrame(e.target.checked)} /> Usar el marco de FincaYa Panamá (se aplica al subir la foto)</label>
          <Field label="Imagen" hint="Foto real del agro. Con el marco queda cuadrada 1080×1080."><input type="file" accept="image/*" onChange={upload} disabled={up} /></Field>
          <div className="chips">
            {['facebook', 'instagram'].map((n) => (
              <label key={n} className="check"><input type="checkbox" checked={nets[n]} onChange={(e) => setNets({ ...nets, [n]: e.target.checked })} /> {n === 'facebook' ? 'Facebook' : 'Instagram'}</label>
            ))}
          </div>
          <button className="btn btn--fill" disabled={busy || up || !text.trim() || !networks.length} onClick={publish}>{busy ? 'Publicando…' : up ? 'Subiendo imagen…' : 'Publicar ahora'}</button>
          {res && <div className="notice">{Object.entries(res).map(([k, v]) => <p key={k} style={{ margin: 0 }}><strong>{k}:</strong> {String(v)}</p>)}</div>}
        </div>
        <div className="card preview">
          <p className="muted small">Vista previa</p>
          <div className="preview__head"><img src="/apple-touch-icon.png" alt="" width="36" height="36" /><strong>{BRAND.name}</strong></div>
          {img ? <img className="preview__img" src={img} alt="" /> : <div className="preview__img preview__img--empty">Sin imagen</div>}
          <p className="preview__text">{text}</p>
        </div>
      </div>
      <h2 className="h2">Historial</h2>
      {!hist.data ? <Loading /> : !hist.data.length ? <p className="empty">Aún no hay publicaciones de marca.</p> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Publicación</th><th>Redes</th><th>Resultado</th></tr></thead>
          <tbody>{hist.data.map((b) => (
            <tr key={b.id}>
              <td><span className="clamp">{b.message}</span><br /><Ago iso={b.created_at} /></td>
              <td>{(b.networks || []).map((n) => <span key={n} className={`net net--${n}`} style={{ marginRight: 4 }}>{n}</span>)}</td>
              <td className="small">{Object.entries(b.results || {}).map(([k, v]) => <div key={k}>{k}: {String(v).startsWith('publicado') ? '✅ ' : '⚠️ '}{String(v).replace(/^publicado ?/, '')}</div>)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  )
}

function Comments() {
  const { data, reload } = useAsync(() => api.admin.comments(), [])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [errs, setErrs] = useState([])
  const sync = async () => {
    setBusy(true); setMsg(''); setErrs([])
    try {
      const r = await api.admin.syncComments(30)
      setErrs(r.errors || [])
      setMsg(`Revisamos ${r.checked} de ${r.posts} publicaciones. ${r.added ? `Comentarios nuevos: ${r.added}.` : 'No hay comentarios nuevos.'}${r.errors?.length ? ` No se pudieron leer ${r.errors.length}.` : ''}`)
      reload()
    } catch (e) { setMsg(e.message || 'No se pudo consultar Facebook e Instagram.') } finally { setBusy(false) }
  }
  if (!data) return <Loading />
  return (
    <>
    <div className="card form-card">
      <p className="muted">Los comentarios llegan solos desde Facebook e Instagram. Si falta alguno, búscalo aquí: revisa las publicaciones de los últimos 30 días.</p>
      <button className="btn btn--fill" onClick={sync} disabled={busy}>{busy ? 'Buscando…' : 'Buscar comentarios nuevos'}</button>
      {msg && <p className="notice">{msg}</p>}
      {errs.length > 0 && <ul className="muted small">{errs.map((x, i) => <li key={i}>{x}</li>)}</ul>}
    </div>
    <div className="table-wrap"><table className="table">
      <thead><tr><th>Comentario</th><th>Anuncio</th><th>Estado</th></tr></thead>
      <tbody>{data.map((c) => (
        <tr key={c.id}>
          <td><span className={`net net--${c.network}`}>{c.network}</span> <strong>{c.author_name}</strong>: {c.message}<br /><Ago iso={c.created_at} /></td>
          <td><Link to={`/anuncio/${c.listing?.slug}`}>{c.listing?.title}</Link></td>
          <td>{c.reply ? <span className="status status--aprobado">Respondido</span> : <span className="status status--pendiente">Sin responder</span>}</td>
        </tr>
      ))}</tbody>
    </table></div>
    </>
  )
}

function Ads() {
  const { data, reload } = useAsync(() => api.admin.ads(), [])
  const empty = { placement: 'home_top', advertiser: '', image_url: '', link_url: '', ends_at: '', active: true }
  const [f, setF] = useState(empty)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <>
      <div className="card form-card">
        <p className="filters__h">Nuevo espacio publicitario</p>
        <form className="form form--3" onSubmit={async (e) => { e.preventDefault(); await api.admin.saveAd({ ...f, ends_at: f.ends_at || null }); setF(empty); reload() }}>
          <Field label="Ubicación"><select value={f.placement} onChange={set('placement')}>{Object.entries(AD_PLACEMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Anunciante"><input required value={f.advertiser} onChange={set('advertiser')} /></Field>
          <Field label="Imagen (URL)" hint="Banner horizontal, 1200×200"><input value={f.image_url} onChange={set('image_url')} /></Field>
          <Field label="Enlace"><input value={f.link_url} onChange={set('link_url')} /></Field>
          <Field label="Termina"><input type="date" value={f.ends_at} onChange={set('ends_at')} /></Field>
          <div className="form__actions"><button className="btn btn--fill">Guardar</button></div>
        </form>
      </div>
      {!data ? <Loading /> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Anunciante</th><th>Ubicación</th><th>Impresiones / clics</th><th>Activo</th></tr></thead>
          <tbody>{data.map((a) => (
            <tr key={a.id}>
              <td>{a.advertiser}</td><td>{AD_PLACEMENTS[a.placement]}</td><td className="num">{a.impressions} / {a.clicks}</td>
              <td><button className={`btn btn--xs ${a.active ? 'btn--fill' : 'btn--ghost'}`} onClick={() => api.admin.saveAd({ id: a.id, active: !a.active }).then(reload)}>{a.active ? 'Activo' : 'Inactivo'}</button></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  )
}

function Reports() {
  const { data, reload } = useAsync(() => api.admin.reports(), [])
  if (!data) return <Loading />
  if (!data.length) return <p className="empty">No hay reportes.</p>
  return (
    <div className="table-wrap"><table className="table">
      <thead><tr><th>Anuncio</th><th>Motivo</th><th>Estado</th><th></th></tr></thead>
      <tbody>{data.map((r) => (
        <tr key={r.id}>
          <td><Link to={`/anuncio/${r.listing?.slug}`}>{r.listing?.title}</Link><br /><Ago iso={r.created_at} /></td>
          <td>{r.reason}{r.details && <><br /><span className="muted small">{r.details}</span></>}</td>
          <td><span className={`status status--${r.status === 'abierto' ? 'pendiente' : 'aprobado'}`}>{r.status}</span></td>
          <td>{r.status === 'abierto' && <button className="btn btn--ghost btn--xs" onClick={() => api.admin.resolveReport(r.id).then(reload)}>Marcar resuelto</button>}</td>
        </tr>
      ))}</tbody>
    </table></div>
  )
}
