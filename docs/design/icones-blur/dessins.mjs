// Icônes des thèmes de Blur absentes des illustrations existantes, dessinées pour Quiz'in dans le même style :
// contour bleu nuit, aplats, ombre dure. Grille de 96 unités. Exportées en PNG par exporter.mjs.
const C = { ink: '#10205a', red: '#ff5a6e', yellow: '#ffd23d', blue: '#3a9cff', green: '#2fcf86', leaf: '#1f9d55', cream: '#fff6e6', violet: '#9b5cff', orange: '#ff9a3d', cyan: '#8fe3ff', brown: '#c98a4b', grey: '#c9d4ea' }
const p = (d, fill = 'none') => `<path d="${d}" fill="${fill}"/>`
const c = (x, y, r, fill = 'none') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const e = (x, y, rx, ry, fill, turn = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" transform="rotate(${turn} ${x} ${y})"/>`
const r = (x, y, w, h, radius, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}"/>`
const dot = (x, y, radius) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${C.ink}" stroke="none"/>`
const shine = (d) => `<path d="${d}" fill="none" stroke="#ffffff" stroke-opacity=".75" stroke-width="4"/>`

export const DRAWINGS = {
  paw: e(20, 46, 8.5, 12, C.orange, -22) + e(38, 27, 9, 13, C.orange, -6) + e(60, 27, 9, 13, C.orange, 6) + e(78, 46, 8.5, 12, C.orange, 22)
    + p('M49 45c-13 0-23 13-25 23c-2 11 7 17 15 14c7-3 13-3 20 0c8 3 17-3 15-14c-2-10-12-23-25-23Z', C.orange),
  dog: p('M30 24C18 18 8 26 9 42c1 12 8 20 16 17Z', '#8a5a33') + p('M66 24c12-6 22 2 21 18c-1 12-8 20-16 17Z', '#8a5a33')
    + p('M48 16c-18 0-27 13-27 32c0 20 11 34 27 34s27-14 27-34c0-19-9-32-27-32Z', C.brown)
    + p('M48 50c-11 0-17 7-17 15c0 10 8 16 17 16s17-6 17-16c0-8-6-15-17-15Z', C.cream)
    + p('M41 70c0 14 14 14 14 0Z', C.red) + dot(37, 41, 4.2) + dot(59, 41, 4.2) + `<ellipse cx="48" cy="57" rx="7" ry="5" fill="${C.ink}" stroke="none"/>` + p('M48 60v6M39 68c4 4 14 4 18 0'),
  bird: p('M14 60L4 50l4 18Z', C.blue) + p('M74 30c-5-11-21-13-30-3c-7 8-9 18-20 24c-6 3-11 6-14 11c12 14 34 18 48 9c14-8 18-24 16-41Z', C.blue)
    + p('M72 31l15 5l-14 7Z', C.yellow) + p('M54 72c-8 5-19 5-28 2c10-4 21-10 26-19c5 4 6 11 2 17Z', C.cream) + p('M58 46c-4 12-16 18-28 16c8-5 10-14 18-20c4-3 9-1 10 4Z', C.violet) + dot(62, 32, 3.8) + p('M42 78v10M52 77v10M37 88h9M48 88h9'),
  fish: p('M66 48l22-18c-3 12-3 24 0 36Z', C.yellow) + p('M36 28c6-12 18-13 26-9c-3 5-4 9-3 14Z', C.yellow) + p('M8 48c10-18 24-23 36-22c12 1 21 10 28 22c-7 12-16 21-28 22c-12 1-26-4-36-22Z', C.orange)
    + p('M36 28c7 12 7 28 0 40M52 28c6 12 6 28 0 40') + c(23, 43, 5.5, C.cream) + dot(22, 43, 2.5) + p('M11 54c4 1 8 0 10-3'),
  butterfly: p('M46 46C38 20 10 12 10 32c0 14 14 22 34 20Z', C.violet) + p('M50 46c8-26 36-34 36-14c0 14-14 22-34 20Z', C.violet)
    + p('M44 52C26 50 14 62 22 76c8 12 22 0 24-18Z', C.red) + p('M52 52c18-2 30 10 22 24c-8 12-22 0-24-18Z', C.red)
    + c(26, 34, 5, C.yellow) + c(70, 34, 5, C.yellow) + p('M45 28c-2-8-7-13-13-14M51 28c2-8 7-13 13-14') + `<rect x="43.5" y="28" width="9" height="48" rx="4.5" fill="${C.ink}" stroke="none"/>`,
  flower: p('M48 56v34', 'none') + p('M48 82c-14 2-22-5-23-16c13-1 21 5 23 16Z', C.green) + p('M48 78c12 0 19-7 20-16c-12 0-19 6-20 16Z', C.green)
    + [0, 72, 144, 216, 288].map((turn) => `<ellipse cx="48" cy="20" rx="10.5" ry="13.5" fill="${C.red}" transform="rotate(${turn} 48 36)"/>`).join('') + c(48, 36, 9, C.yellow),
  mountain: p('M46 82L68 36l24 46Z', C.blue) + p('M4 82L38 18l34 64Z', C.violet) + p('M38 18L24 45l8 6l7-7l8 8l6-5Z', C.cream) + p('M68 36l-8 16l8 4l9-3Z', C.cream) + p('M4 82h88') + c(78, 20, 8, C.yellow),
  wave: p('M6 76C6 40 28 16 58 20c18 3 28 16 27 30c-6-10-20-13-27-4c-7 10 2 24 20 24c5 0 9-1 13-3v19H6Z', C.blue) + p('M85 50c-6-10-20-13-27-4c-3 4-3 8-2 12c-10-12-2-27 12-28c10 0 17 10 17 20Z', C.cream) + p('M16 74c5-5 10-5 15 0s10 5 15 0M22 56c2-10 8-19 17-23'),
  palette: p('M48 12C25 12 8 28 8 49c0 20 16 35 36 35c8 0 11-5 9-11c-3-8 1-14 10-14h11c10 0 15-6 14-16C86 25 69 12 48 12Z', C.brown) + c(28, 34, 6.5, C.red) + c(48, 26, 6.5, C.yellow) + c(68, 36, 6.5, C.blue) + c(24, 55, 6.5, C.green),
  painting: p('M34 20L48 8l14 12') + r(10, 20, 76, 62, 5, C.yellow) + r(20, 30, 56, 42, 2, C.cyan) + c(62, 41, 5.5, C.cream) + p('M20 72V62l16-16l15 15l8-7l17 14v4Z', C.green),
  plane: p('M88 12c-5-6-13-3-18 2L54 30L16 20l-8 8l31 17l-15 16l-12-2l-6 6l17 9l9 17l6-6l-2-12l16-15l17 31l8-8L67 43l16-16c5-5 8-11 5-15Z', C.cream) + p('M72 20c3-3 6-4 9-3', 'none') + p('M39 45L54 30l13 13L52 58Z', C.blue),
  castle: r(14, 40, 20, 44, 1, C.grey) + r(62, 40, 20, 44, 1, C.grey) + r(32, 50, 32, 34, 1, C.cream) + p('M10 42L24 18l14 24Z', C.red) + p('M58 42L72 18l14 24Z', C.red) + p('M32 50v-8h7v5h6v-5h6v5h6v-5h7v8Z', C.cream) + p('M40 84V70c0-11 16-11 16 0v14Z', C.brown) + p('M24 54v8M72 54v8') + p('M8 84h80'),
  book: p('M48 26C36 16 22 15 8 18v58c14-3 28-2 40 8c12-10 26-11 40-8V18c-14-3-28-2-40 8Z', C.red) + p('M48 26c-9-8-20-10-32-9v50c12-1 23 2 32 10c9-8 20-11 32-10V17c-12-1-23 1-32 9Z', C.cream) + p('M48 26v51M25 32c5 0 10 1 14 4M25 45c5 0 10 1 14 4M71 32c-5 0-10 1-14 4M71 45c-5 0-10 1-14 4'),
  rocket: p('M34 62c-12 0-16 10-18 22c12-2 22-6 22-18Z', C.yellow) + p('M38 36c-14-2-22 4-26 16l17 2ZM60 58c2 14-4 22-16 26l-2-17Z', C.red) + p('M86 10c-26-2-46 14-58 44l14 14C72 56 88 36 86 10Z', C.cream) + p('M86 10c-8-1-15 0-22 3c4 9 10 15 19 19c2-7 3-14 3-22Z', C.red) + c(55, 41, 8, C.blue),
  planet: c(48, 48, 27, C.violet) + p('M24 37c14 6 32 5 46-5M22 54c18 7 38 5 51-6') + `<path d="M25 59C8 70 2 78 6 82c7 7 34-6 56-27S96 17 90 11c-4-4-14 1-25 9" fill="none" stroke="${C.ink}" stroke-width="11"/><path d="M25 59C8 70 2 78 6 82c7 7 34-6 56-27S96 17 90 11c-4-4-14 1-25 9" fill="none" stroke="${C.yellow}" stroke-width="4"/>`,
  crown: p('M14 72L8 28l22 18l18-30l18 30l22-18l-6 44Z', C.yellow) + r(14, 70, 68, 13, 3, C.orange) + c(48, 14, 5.5, C.red) + c(8, 27, 5, C.blue) + c(88, 27, 5, C.blue) + c(48, 55, 6, C.red),
  camera: p('M32 28l6-12h20l6 12Z', C.red) + r(8, 26, 80, 54, 9, C.red) + p('M10 42h76v22H10Z', C.cream) + c(48, 53, 20, C.grey) + c(48, 53, 11, C.blue) + c(76, 34.5, 2.5, C.yellow) + shine('M43 51c1-3 3-4 5-4'),
  burger: p('M12 44c0-34 72-34 72 0Z', C.orange) + p('M14 66h68v4c0 9-6 14-14 14H28c-8 0-14-5-14-14Z', C.orange) + r(10, 54, 76, 13, 6, '#8a5a33') + p('M10 45h76c2 8-7 11-12 6c-5 7-12 7-17 1c-5 7-13 7-18 0c-5 6-13 6-17-1c-5 5-14 2-12-6Z', C.green) + p('M34 28l4 2M48 23v4M62 28l-4 2', 'none'),
  cake: p('M48 22v12', 'none') + p('M48 6c7 8 6 15 0 15s-7-7 0-15Z', C.yellow) + r(12, 50, 72, 32, 6, C.cream) + p('M12 56c0-14 8-20 18-20h36c10 0 18 6 18 20c0 10-12 10-12 0c0 12-12 12-12 0c0 14-12 14-12 0c0 12-12 12-12 0c0 10-12 10-12 0c0 10-12 10-12 0Z', C.red) + p('M5 82h86'),
  trophy: p('M26 22H8c0 18 8 28 22 28M70 22h18c0 18-8 28-22 28') + p('M24 12h48v22c0 18-10 27-24 27s-24-9-24-27Z', C.yellow) + r(42, 60, 12, 12, 1, C.yellow) + r(26, 72, 44, 12, 3, C.blue) + p('M48 23l4 8l8 1l-6 6l1 8l-7-4l-7 4l1-8l-6-6l8-1Z', C.cream),
}

export function svgOf(id) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" style="filter:drop-shadow(.03em .03em 0 rgba(16,32,90,.35))"><g transform="translate(3.5 3.5) scale(.9)" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${DRAWINGS[id]}</g></svg>`
}
