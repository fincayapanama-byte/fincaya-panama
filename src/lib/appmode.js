// Modo app: la interfaz tipo aplicación (barra inferior, buscador arriba) solo se activa
// dentro de la app de Android (Capacitor). La web normal nunca la ve.
// Para probarla en un navegador: abrir cualquier página con ?modoapp=1 (y ?modoapp=0 para quitarla).
const KEY = 'fy_app_mode'
function detect() {
  try {
    if (window.Capacitor?.isNativePlatform?.()) return true
    const q = new URLSearchParams(window.location.search).get('modoapp')
    if (q === '1') sessionStorage.setItem(KEY, '1')
    if (q === '0') sessionStorage.removeItem(KEY)
    return sessionStorage.getItem(KEY) === '1'
  } catch { return false }
}
export const APP_MODE = typeof window !== 'undefined' && detect()
if (APP_MODE) document.documentElement.classList.add('app-mode')
