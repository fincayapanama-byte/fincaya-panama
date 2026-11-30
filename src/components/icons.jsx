// Iconos SVG en línea (sin dependencias). Heredan el color del texto.
const S = ({ children, size = 20, fill = 'currentColor', ...p }) => (
  <svg className="ico" width={size} height={size} viewBox="0 0 24 24" fill={fill} aria-hidden="true" {...p}>{children}</svg>
)
export const IcoWhatsApp = (p) => <S {...p}><path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.93.95-3.48-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.99 6.67 2.77a9.37 9.37 0 0 1 2.76 6.68c0 5.2-4.24 9.43-9.45 9.43zm8.04-17.47A11.3 11.3 0 0 0 12.04.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.3l5.7-1.5a11.33 11.33 0 0 0 5.76 1.47h.01c6.26 0 11.36-5.1 11.36-11.36 0-3.03-1.18-5.89-3.32-8.03z"/></S>
export const IcoPhone = (p) => <S fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></S>
export const IcoInstagram = (p) => <S fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" {...p}><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.6" cy="6.4" r="1" fill="currentColor" stroke="none"/></S>
export const IcoFacebook = (p) => <S {...p}><path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.7 4.53-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z"/></S>
export const IcoTikTok = (p) => <S {...p}><path d="M19.6 6.7a4.8 4.8 0 0 1-3.8-4.2V2h-3.4v13.4a2.9 2.9 0 0 1-5.2 1.7 2.9 2.9 0 0 1 3.2-4.5V9.1a6.3 6.3 0 0 0-5.4 10.7 6.3 6.3 0 0 0 10.8-4.4V8.6a8.2 8.2 0 0 0 4.8 1.5V6.7h-1z"/></S>
export const IcoGlobe = (p) => <S fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" {...p}><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></S>
export const IcoMail = (p) => <S fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></S>
export const IcoArrow = (p) => <S size={18} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M5 12h14M13 6l6 6-6 6"/></S>
export const IcoChevron = (p) => <S size={18} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="m9 6 6 6-6 6"/></S>
export const IcoMap = (p) => <S fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4z"/><path d="M9 4v13M15 6.5v13"/></S>
export const handle = (s) => String(s || '').trim().replace(/^https?:\/\/[^/]+\//, '').replace(/^@+/, '').replace(/\/$/, '')

// Iconos de línea por categoría (trazo fino, estilo uniforme)
const L = (p) => <S size={26} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...p} />
const CAT_PATHS = {
  ganaderia: <><path d="M5 9c-1.7 0-3-1.2-3-2.6L4 6l2 1h12l2-1 2 .4C22 7.8 20.7 9 19 9"/><path d="M6 7.5c0 4 1.2 8.5 3 10.5h6c1.8-2 3-6.5 3-10.5"/><path d="M9.5 18v1.5a2.5 2.5 0 0 0 5 0V18"/><circle cx="9.5" cy="11.5" r=".6" fill="currentColor"/><circle cx="14.5" cy="11.5" r=".6" fill="currentColor"/></>,
  porcicultura: <><path d="M4 12.5C4 9 7.6 6.5 12 6.5c3 0 5.6 1.1 6.9 2.9L21 9v4l-1.6.6c-.6 2.6-3 4.6-6 5V21h-2v-2.4h-3V21h-2v-3.2C5 16.6 4 14.7 4 12.5z"/><path d="M6.5 7.8 6 5l2.6 1.6"/><circle cx="15.5" cy="10.8" r=".6" fill="currentColor"/><path d="M4 12.5c-1 0-2-.6-2-1.6"/></>,
  avicultura: <><path d="M8 20h8"/><path d="M10 20v-2.2M14 20v-2.2"/><path d="M6 10.5C6 7 8.5 4 12 4c2 0 3.2 1 3.8 2.3L18 7l-1.8 1.2c.5 1 .8 2.1.8 3.3 0 3.6-2.5 6.3-6 6.3s-5-2.6-5-5.2c-1.6-.3-2.5-1.2-2.5-2.4L6 10.5z"/><circle cx="13.8" cy="7.5" r=".6" fill="currentColor"/><path d="M11.5 4c.2-1 1-1.8 2-2"/></>,
  ovinocultura: <><path d="M7.5 9.5a2.5 2.5 0 0 1 4-2 2.5 2.5 0 0 1 4.3.8 2.5 2.5 0 0 1 2.2 4 2.5 2.5 0 0 1-2 4H8a2.5 2.5 0 0 1-2-4 2.5 2.5 0 0 1 1.5-2.8z"/><path d="M9 16.3V20M15 16.3V20"/><path d="M6 11.5 3.5 10.8c0-1.6 1-2.8 2.5-2.8"/></>,
  agricultura: <><path d="M12 21v-9"/><path d="M12 12C12 8 9 5 4.5 5 4.5 9 7.5 12 12 12z"/><path d="M12 15c0-4 3-7 7.5-7 0 4-3 7-7.5 7z"/><path d="M5 21h14"/></>,
  insumos: <><path d="M6 8h12l-1.2 12.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 8z"/><path d="M8.5 8V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V8"/><path d="M12 11.5c1.6 1.8 2.3 3 2.3 4a2.3 2.3 0 0 1-4.6 0c0-1 .7-2.2 2.3-4z"/></>,
  maquinaria: <><circle cx="7" cy="16.5" r="3.5"/><circle cx="7" cy="16.5" r=".8" fill="currentColor"/><circle cx="18" cy="18" r="2"/><path d="M10.5 16.5H16M3.5 14V9.5h7l1.5 4.5h6.5a2 2 0 0 1 2 2v2"/><path d="M5.5 9.5V5h4l1 4.5"/><path d="M15 14V8"/></>,
  servicios: <><path d="M10.5 6.5a4 4 0 0 1 5.2-3.8l-2.4 2.4.6 2.4 2.4.6 2.4-2.4a4 4 0 0 1-5.1 5.2L7 17.5a1.8 1.8 0 0 1-2.5-2.5l6.6-6.6c-.4-.6-.6-1.2-.6-1.9z"/></>,
  'fincas-propiedades': <><path d="M3 11 12 4l9 7"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/><path d="M2 20h20"/></>,
}
export const CatIcon = ({ slug, ...p }) => <L {...p}>{CAT_PATHS[slug] || CAT_PATHS.agricultura}</L>

// Ilustraciones 3D de las categorías (modo app). Si una categoría no tiene, se usa el ícono de línea.
const CAT_IMG = { ganaderia: 'cat-ganaderia', porcicultura: 'cat-porcicultura', avicultura: 'cat-avicultura', ovinocultura: 'cat-ovinocultura', agricultura: 'cat-agricultura', maquinaria: 'cat-maquinaria', insumos: 'cat-insumos', todo: 'cat-todo', 'fincas-propiedades': 'av-registro', servicios: 'cat-servicios' }
export const CatImg = ({ slug, size = 60 }) => (CAT_IMG[slug]
  ? <img className="catimg" src={`/icons/${CAT_IMG[slug]}.png`} width={size} height={size} alt="" loading="lazy" decoding="async" />
  : <CatIcon slug={slug} size={size * 0.45} />)
