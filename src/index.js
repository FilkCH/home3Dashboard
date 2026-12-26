import { HomeCard } from './card.js';
import { loadFonts } from './styles/fonts.js';

// These names are used in existing dashboards, do not change them.
const CARD_TYPE = 'wohnung-3d-card';

loadFonts();
if (!customElements.get(CARD_TYPE)) {
  customElements.define(CARD_TYPE, HomeCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: CARD_TYPE,
    name: 'Wohnung 3D',
    description: '3D map of the apartment with Hue light switches',
  });
}
