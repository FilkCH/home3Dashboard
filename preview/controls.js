import { SCENES } from './scenes.js';

const WEATHER = [
  'sunny',
  'partlycloudy',
  'cloudy',
  'rainy',
  'pouring',
  'snowy',
  'fog',
  'windy',
  'lightning-rainy',
  'clear-night',
];
/** [label, month from 0, day] */
const DATES = [['Today'], ['20 March', 2, 20], ['21 June', 5, 21], ['21 December', 11, 21]];
const LANGUAGES = { en: 'English', de: 'Deutsch' };

const options = (entries) =>
  entries.map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
const minutesOf = (date) => date.getHours() * 60 + date.getMinutes();

/** Bar above the preview: scenes, time, date, weather and language. */
export function createControls({ card, homeAssistant, frame }) {
  const bar = document.createElement('div');
  bar.className = 'controls';
  bar.innerHTML = `
    <div role="group" aria-label="Scenes">
      ${Object.keys(SCENES)
        .map((name) => `<button data-scene="${name}">${name}</button>`)
        .join('')}
    </div>
    <div>
      <input type="range" min="0" max="1435" step="5" aria-label="Time"><output></output>
      <select data-control="date" aria-label="Date">${options(DATES.map(([label], i) => [i, label]))}</select>
      <select data-control="weather" aria-label="Weather">${options(WEATHER.map((w) => [w, w]))}</select>
      <select data-control="language" aria-label="Language">${options(Object.entries(LANGUAGES))}</select>
    </div>`;
  const slider = bar.querySelector('input');
  const output = bar.querySelector('output');
  const control = (name) => bar.querySelector(`[data-control=${name}]`);

  function showTime() {
    const [, month, day] = DATES[control('date').value];
    const time = new Date();
    if (month !== undefined) time.setMonth(month, day);
    time.setHours(0, +slider.value, 0, 0);
    card.simulatedTime = time;
    output.textContent = card.format.time(time);
    card.tick();
  }

  function showScene(name) {
    const scene = SCENES[name];
    homeAssistant.reset();
    card.details.close();
    card.idle.wake();
    if (card.arrange.active) card.arrange.setActive(false);
    card.roomPanel.close();
    card.airView.show(null);
    resizeTo(scene.size);

    const [hours, minutes] = scene.time?.split(':').map(Number) ?? [];
    slider.value = scene.time ? hours * 60 + minutes : minutesOf(new Date());
    control('weather').value = scene.weather || 'sunny';
    homeAssistant.setStates({ 'weather.home': control('weather').value });
    showTime();
    if (!scene.time) {
      card.simulatedTime = null; // the clock keeps running
      card.tick();
    }
    scene.apply?.({ card, homeAssistant });
    for (const button of bar.querySelectorAll('[data-scene]'))
      button.setAttribute('aria-pressed', button.dataset.scene === name);
  }

  function resizeTo(size) {
    frame.style.width = size ? `${size[0]}px` : '';
    card.setConfig({ ...card.config, height: size ? `${size[1]}px` : undefined });
    card.viewport.resize();
  }

  bar.onclick = (event) => {
    const { scene } = event.target.dataset;
    if (scene) showScene(scene);
  };
  slider.oninput = control('date').onchange = showTime;
  control('weather').onchange = (event) => {
    homeAssistant.setStates({ 'weather.home': event.target.value });
    card.tick();
  };
  control('language').onchange = (event) => {
    // most texts are written once at the start, so begin again
    location.search = `?language=${event.target.value}`;
  };
  control('language').value = card.config.language;
  requestAnimationFrame(() => showScene('Now'));
  return bar;
}
