import bold from './fonts/bold.woff?inline';
import regular from './fonts/regular.woff?inline';

const STYLE_ID = 'w3d-font';
const face = (weight, url) => `@font-face {
  font-family: "Wohnung Grotesk"; font-weight: ${weight}; font-display: swap;
  src: url(${url}) format("woff");
}`;

/** Fonts must be added to the page itself, browsers ignore @font-face inside a shadow DOM. */
export function loadFonts() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = face(400, regular) + face(700, bold);
  document.head.append(style);
}
