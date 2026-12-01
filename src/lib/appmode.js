// Modo app: la interfaz tipo aplicación (barra inferior, buscador arriba) solo se activa
// dentro de la app de Android (Capacitor). La web normal nunca la ve.
// Para probarla en un navegador: abrir cualquier página con ?modoapp=1 (y ?modoapp=0 para quitarla).
const KEY = 'fy_app_mode'
function detect() {
  try {
    if (window.Capacitor?.isNativePlatform?.()) return true
    // App instalada desde el navegador (iPhone: "Añadir a pantalla de inicio"; Android: "Instalar app") en un celular o tableta
    const standalone = window.navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches
    if (standalone && window.matchMedia?.('(max-width: 900px)').matches) return true
    const q = new URLSearchParams(window.location.search).get('modoapp')
    if (q === '1') sessionStorage.setItem(KEY, '1')
    if (q === '0') sessionStorage.removeItem(KEY)
    return sessionStorage.getItem(KEY) === '1'
  } catch { return false }
}
export const APP_MODE = typeof window !== 'undefined' && detect()
if (APP_MODE) document.documentElement.classList.add('app-mode')
// iPhone con la app instalada: la barra de estado queda transparente, hay que respetar las zonas seguras
if (typeof window !== 'undefined' && window.navigator.standalone === true) document.documentElement.classList.add('ios-standalone')
export const IS_IOS = typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
export const IS_STANDALONE = typeof window !== 'undefined' && (window.navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches)

// Botón atrás de Android: vuelve a la pantalla anterior y, desde el inicio, cierra la app
if (APP_MODE) {
  try {
    const App = window.Capacitor?.Plugins?.App || window.Capacitor?.registerPlugin?.('App')
    App?.addListener?.('backButton', () => {
      const p = window.location.pathname
      if (p !== '/' && window.history.length > 1) window.history.back()
      else if (p !== '/') window.location.assign('/')
      else App.exitApp?.()
    })
  } catch { /* sin plugin: Android usa su comportamiento normal */ }
}
