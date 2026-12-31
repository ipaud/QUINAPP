// QuinApp identity (Manual de marca 2.0). Single source for the logo and icons: web SVGs
// and app icons are generated from here by scripts/brand-assets.mjs, and the PDF cards
// draw the logo directly.

export const BRAND_COLORS = {
  accent: '#ffe234', // groc QuinApp: identitat / destacats
  brand: '#ff4b4b',  // vermell acció: CTA
  ink: '#0d0d0d',
  bg: '#faf9f6',     // crema
  live: '#8edb8a',
};

// One flat ink, never outlined or shadowed.
export const LOGO = {
  width: 222,
  height: 104,
  path: 'M65 98L65 6L54.50 6L54.50 88L45.50 88L45.50 6L35 6L35 98ZM82 104L82 0L70 0L70 104ZM106.50 93L117 93L117 11L106.50 11L106.50 48.85L97.50 11L87 11L87 93L97.50 93L97.50 55.15ZM141.50 62L141.50 102L152 102L152 2L122 2L122 102L132.50 102L132.50 62ZM141.50 52L132.50 52L132.50 12L141.50 12ZM187 63.16L187 23L157 23L157 81L167.50 81L167.50 63.16ZM176.50 53.16L167.50 53.16L167.50 33L176.50 33ZM222 62.80L222 32L192 32L192 72L202.50 72L202.50 62.80ZM211.50 52.80L202.50 52.80L202.50 42L211.50 42ZM33 96L29.40 85L30 85L30 19L0 19L0 85L18.53 85L21 96ZM19.50 67L14.50 67L16.29 75L10.50 75L10.50 29L19.50 29Z',
};

// The word QUINA, for icons from 48 px up.
export const QUINA = {
  width: 152,
  height: 100,
  path: 'M65 94L65 6L54.50 6L54.50 84L45.50 84L45.50 6L35 6L35 94ZM70 100L82 100L82 0L70 0ZM97.50 53L106.50 89L117 89L117 11L106.50 11L106.50 47L97.50 11L87 11L87 89L97.50 89ZM141.50 60L141.50 78L152 78L152 22L122 22L122 78L132.50 78L132.50 60ZM141.50 50L132.50 50L132.50 32L141.50 32ZM33 92L29.40 81L30 81L30 19L0 19L0 81L18.53 81L21 92ZM19.50 63L14.50 63L16.29 71L10.50 71L10.50 29L19.50 29Z',
};

// Below that the letters don't read: the same five heights as bars, on a 16x16 tile.
const BARS_PATH = 'M1 12L3 12L3 4L1 4ZM4 14L6 14L6 2L4 2ZM7 15L9 15L9 1L7 1ZM12 13L12 3L10 3L10 13ZM15 11L15 5L13 5L13 11Z';

export const logoSvg = (color = BRAND_COLORS.ink) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LOGO.width} ${LOGO.height}"><path fill="${color}" d="${LOGO.path}"/></svg>\n`;

export const faviconSvg = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="${BRAND_COLORS.accent}" d="M0 0h16v16H0Z"/><path fill="${BRAND_COLORS.ink}" d="${BARS_PATH}"/></svg>\n`;

export const iconSvg = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path fill="${BRAND_COLORS.accent}" d="M0 0h200v200H0Z"/><path fill="${BRAND_COLORS.ink}" fill-rule="evenodd" d="${QUINA.path}" transform="translate(8.8 40) scale(1.2)"/></svg>\n`;
