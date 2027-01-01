/** Stickers dibujados para esta app. Son SVG fijos: no entra nada escrito por la usuaria. */
import type { StickerId } from '../domain/catalog'

const ink = 'stroke="#2a1512" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"'

const ART: Record<StickerId, string> = {
  sol: `<g ${ink}><path fill="#f0b03a" d="M64 12l8 17 15-11 2 19 19-2-9 17 18 9-18 8 9 17-19-1-3 19-15-11-8 18-7-18-16 11-2-19-19 1 9-17-17-8 17-9-8-17 18 2 3-19 15 11z"/><circle cx="64" cy="63" r="23" fill="#f8d27a"/><path fill="none" d="M55 60v3M73 60v3M55 72q9 8 18 0"/></g>`,
  luna: `<g ${ink}><path fill="#f3dfa0" d="M78 14A52 52 0 1 0 112 84 42 42 0 0 1 78 14z"/><path fill="none" d="M44 62q5 5 10 0M48 82q7 6 15 2"/></g><circle cx="40" cy="74" r="5" fill="#e59a8c"/>`,
  estrella: `<g ${ink}><path fill="#e9a93c" d="M64 12l15 33 36 4-27 25 8 36-32-18-32 18 8-36-27-25 36-4z"/><path fill="none" d="M55 60v4M73 60v4M58 74q6 5 12 0"/></g>`,
  corazon: `<g ${ink}><path fill="#cf4a3a" d="M64 112C20 82 10 58 16 38c6-20 34-26 48 0 14-26 42-20 48 0 6 20-4 44-48 74z"/></g><path d="M32 42q4-12 15-12" fill="none" stroke="#f7c9b6" stroke-width="7" stroke-linecap="round"/>`,
  cerezas: `<g ${ink}><path fill="none" d="M38 78Q44 40 82 18Q84 50 88 70"/><path fill="#6f8f4e" d="M82 18q24-8 34 12-22 10-34-12z"/><circle cx="36" cy="90" r="22" fill="#b92a3a"/><circle cx="88" cy="88" r="22" fill="#cf3b45"/></g><path d="M26 84q2-8 9-9M78 82q2-8 9-9" fill="none" stroke="#f6b9ad" stroke-width="5" stroke-linecap="round"/>`,
  hongo: `<g ${ink}><path fill="#f6e8cf" d="M48 66q4 24-4 46h40q-8-22-4-46z"/><path fill="#c23c30" d="M10 68q4-52 54-54 50 2 54 54-54 14-108 0z"/></g><g fill="#f6e8cf"><circle cx="44" cy="40" r="9"/><circle cx="78" cy="32" r="7"/><circle cx="92" cy="54" r="8"/><circle cx="62" cy="58" r="6"/><circle cx="28" cy="59" r="5"/></g>`,
  gato: `<g ${ink}><path fill="#3b3038" d="M22 54L24 14l26 18q14-4 28 0l26-18 2 40q8 52-42 58-50-6-42-58z"/><path fill="#d9929a" stroke-width="2" d="M59 76h10l-5 6z"/></g><ellipse cx="45" cy="62" rx="9" ry="10" fill="#f0c860"/><ellipse cx="83" cy="62" rx="9" ry="10" fill="#f0c860"/><ellipse cx="45" cy="62" rx="3" ry="8" fill="#1c1418"/><ellipse cx="83" cy="62" rx="3" ry="8" fill="#1c1418"/><path d="M64 82q-6 8-13 3M64 82q6 8 13 3M16 76l20 2M14 90l22-4M112 76l-20 2M114 90l-22-4" stroke="#e8d6c8" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  planta: `<g ${ink}><path fill="#6f8f4e" d="M64 72Q28 72 20 30q38 0 44 42z"/><path fill="#8aa860" d="M64 72Q66 26 104 16q8 42-40 56z"/><path fill="#567440" d="M64 74Q84 48 114 56 104 84 64 74z"/><path fill="#b9673e" d="M36 76h56l-8 38H44z"/><path fill="#cf7d4e" d="M31 70h66v13H31z"/></g>`,
  libro: `<g ${ink}><path fill="#2c5363" d="M10 30h108v78H10z"/><path fill="#f6e8cf" d="M64 34Q40 16 16 24v76q26-6 48 10z"/><path fill="#fff4dd" d="M64 34q24-18 48-10v76q-26-6-48 10z"/><path fill="none" stroke-width="3" d="M26 42q14-3 28 5M26 56q14-3 28 5M26 70q14-3 28 5M102 42q-14-3-28 5M102 56q-14-3-28 5"/></g><path fill="#c44a35" d="M88 66h12v34l-6-7-6 7z"/>`,
  taza: `<g ${ink}><path fill="none" stroke-width="5" d="M44 30q-8-9 0-18M64 30q-8-9 0-18M84 30q-8-9 0-18"/><path fill="none" stroke-width="10" d="M92 56q26-4 22 18-4 18-30 16"/><path fill="#d9a032" d="M20 42h76q2 62-38 68-40-6-38-68z"/><path fill="#6b4431" d="M24 43h68q0 10-34 10T24 43z"/></g>`,
  ojo: `<g ${ink}><path fill="#f6e8cf" d="M6 68Q64 14 122 68 64 118 6 68z"/><circle cx="64" cy="67" r="23" fill="#3c6f82"/><circle cx="64" cy="67" r="10" fill="#1c1418"/><path fill="none" d="M64 30V12M36 40L26 24M92 40l10-16"/></g><circle cx="72" cy="59" r="5" fill="#fff"/>`,
  rayo: `<g ${ink}><path fill="#f2c14e" d="M76 8L24 72h32L44 120l60-70H70z"/></g>`,
  mono: `<g ${ink}><path fill="#a93450" d="M50 76L26 116l20-4 8 10 14-40z"/><path fill="#a93450" d="M78 76l24 40-20-4-8 10-14-40z"/><path fill="#cf5570" d="M64 62Q20 22 10 40q-6 24 4 44 14 8 50-22zM64 62q44-40 54-22 6 24-4 44-14 8-50-22z"/><rect x="50" y="48" width="28" height="30" rx="9" fill="#dd7088"/></g>`,
  flor: `<g ${ink}><g fill="#dd8a9a"><circle cx="64" cy="30" r="20"/><circle cx="97" cy="54" r="20"/><circle cx="84" cy="92" r="20"/><circle cx="44" cy="92" r="20"/><circle cx="31" cy="54" r="20"/></g><circle cx="64" cy="65" r="19" fill="#f2c14e"/><path fill="none" d="M57 62v3M71 62v3M58 72q6 5 12 0"/></g>`,
  lapiz: `<g ${ink}><path fill="#e9a93c" d="M30 74L84 20l24 24-54 54z"/><path fill="#f6e0b8" d="M30 74L16 112l38-14z"/><path fill="#2a1512" d="M21 98l-5 14 14-5z"/><path fill="#d9818c" d="M84 20l8-8q6-4 12 2l10 10q6 6 2 12l-8 8z"/><path fill="none" d="M42 86l54-54"/></g>`,
  limon: `<g ${ink}><path fill="#edc535" d="M14 78q-4-8 6-12 12-44 54-44 14-12 26-4 6 8-2 20 6 44-36 64-22 10-38-6-10-4-10-18z"/><path fill="#6f8f4e" d="M90 22q6-18 30-12-4 20-30 12z"/></g><path d="M36 62q8-20 26-24" fill="none" stroke="#fbeaa0" stroke-width="7" stroke-linecap="round"/>`,
}

/** Con un borde blanco alrededor, como cortado a troquel. */
export const stickerSvg = (kind: StickerId) => {
  const plain = ART[kind]
  const border = plain.replace(/fill="(?!none)[^"]*"/g, 'fill="#fffaf0"').replace(/stroke="[^"]*"/g, 'stroke="#fffaf0"')
  const halo = border.replace(/stroke-width="[^"]*"/g, 'stroke-width="19"')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="-14 -14 156 156">`
    + `<g stroke="#fffaf0" stroke-width="19" stroke-linejoin="round" stroke-linecap="round">${halo}</g>${plain}</svg>`
}

export const stickerUrl = (kind: StickerId) => `data:image/svg+xml,${encodeURIComponent(stickerSvg(kind))}`
