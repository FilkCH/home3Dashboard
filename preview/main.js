import '../src/index.js';
import { createControls } from './controls.js';
import { MockHomeAssistant } from './mock/home-assistant.js';
import css from './preview.css?inline';

/**
 * Preview without Home Assistant. Tests open it with #plain to hide the controls,
 * and reach the card and the simulated home through window.preview.
 */
const plain = location.hash === '#plain';
const style = document.createElement('style');
style.textContent = css;
document.head.append(style);

const homeAssistant = new MockHomeAssistant();
const card = document.createElement('wohnung-3d-card');
const frame = document.createElement('main');
frame.append(card);

const language = new URLSearchParams(location.search).get('language');
card.setConfig(window.previewConfig || (language ? { language } : {}));
if (window.previewStates) homeAssistant.setStates(window.previewStates);
homeAssistant.onChange = (hass) => (card.hass = hass);
card.hass = homeAssistant.hass;
window.preview = { card, homeAssistant };

if (!plain) {
  document.body.append(createControls({ card, homeAssistant, frame }));
  homeAssistant.simulateServerLoad();
}
document.body.append(frame);
