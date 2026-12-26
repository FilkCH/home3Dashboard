import { toCss } from '../../core/color.js';
import { Feature } from '../../core/feature.js';
import { mix, smoothstep } from '../../core/math.js';
import { clearnessOf, skyColors, starShadows } from './sky.js';
import { sunPosition } from './sun-position.js';
import { createWindowLight } from './window-light.js';

const RADIANS = Math.PI / 180;
/** Used when daylight is switched off or the location is unknown: deep night. */
const NO_SUN = { elevation: -90, azimuth: 0 };

/** Light colors as linear rgb. */
const LOW_SUN = [1.25, 0.52, 0.17];
const HIGH_SUN = [1, 0.83, 0.57];
const TWILIGHT = [1, 0.8, 0.72];
const CLEAR_SKY = [0.8, 0.9, 1];
const CLOUDY_SKY = [0.9, 0.95, 1];
const NIGHT_AMBIENT = [0.055, 0.085, 0.13];
const DAY_AMBIENT = [0.12, 0.145, 0.175];

const scale = (color, factor) => color.map((v) => v * factor);

/** Sky, sunlight through the windows and shadows, by time, location and weather. */
export class Daylight extends Feature {
  constructor(card) {
    super(card);
    /** light sources for the renderer: [{ map, color }] */
    this.lights = [];
    this.sun = null;
    /** false = daylight is switched off or the location is unknown */
    this.sunKnown = false;
  }

  init() {
    this.$('.stars').style.boxShadow = starShadows();
    if (this.scene.renderer) this.windowLight = createWindowLight();
    this.render();
  }

  tick() {
    this.render();
  }

  /** [latitude, longitude] as set in Home Assistant */
  get location() {
    const { latitude, longitude } = this.hass.config || {};
    return latitude != null && longitude != null ? [+latitude, +longitude] : null;
  }

  #findSun() {
    if (this.config.daylight === false) return null;
    const { location } = this;
    if (location) return sunPosition(+(this.card.sunPath.previewTime || this.card.now()), ...location);
    const { elevation, azimuth } = this.hass.states['sun.sun']?.attributes || {};
    return elevation != null ? { elevation, azimuth } : null;
  }

  render() {
    const found = this.#findSun();
    this.sunKnown = !!found;
    const { condition } = this.card.weather;
    const key = found ? `${found.elevation.toFixed(1)} ${found.azimuth.toFixed(1)} ${condition}` : 'none';
    if (key === this.lastKey) return;
    this.lastKey = key;

    const { elevation, azimuth } = found || NO_SUN;
    const clearness = clearnessOf(condition);
    this.sun = {
      elevation,
      /** 0 = night, 1 = day */
      daylight: smoothstep(-8, 9, elevation),
      /** strength of direct sunlight */
      strength: smoothstep(-0.3, 4, elevation) * clearness,
      /** 0 = at the horizon, 1 = high up */
      height: smoothstep(1, 24, elevation),
      grayness: (1 - clearness) * 0.72,
      clearness,
      /** compass direction on the floor plan as [x, z] */
      heading: [Math.sin(azimuth * RADIANS), -Math.cos(azimuth * RADIANS)],
    };
    this.#paintSky(!!found);
    if (this.scene.renderer) this.#lightRooms();
  }

  #paintSky(starsVisible) {
    const { elevation, clearness, height, grayness } = this.sun;
    const sky = this.$('.sky');
    const sun = this.$('.sun');
    sky.style.opacity = smoothstep(-10, -2, elevation);
    sky.style.setProperty('--sky', skyColors(elevation, grayness).map(toCss).join());
    sun.style.opacity = smoothstep(-7, 0, elevation) * (0.12 + 0.88 * clearness) * (1 - 0.35 * height);
    sun.style.setProperty('--sun-color', toCss(mix([255, 150, 84], [255, 240, 206], height)));
    const throughClouds = clearness > 0.6 ? 1 : clearness > 0.3 ? 0.4 : 0;
    this.$('.stars').style.opacity = starsVisible ? (1 - smoothstep(-12, -4, elevation)) * throughClouds : 0;
    this.$('.stage').classList.toggle('day', elevation > -3);
  }

  #lightRooms() {
    const { elevation, daylight, strength, height, grayness, heading } = this.sun;
    const sunColor = mix(LOW_SUN, HIGH_SUN, height);
    const skyLight = mix(TWILIGHT, mix(CLEAR_SKY, CLOUDY_SKY, grayness), smoothstep(-2, 14, elevation));
    const { outside, openings } = this.windowLight;
    this.lights = [
      { map: outside, color: scale(skyLight, daylight * 0.36) },
      ...openings.map((opening) => {
        const facesSun = Math.max(0, opening.outside[0] * heading[0] + opening.outside[1] * heading[1]);
        const shaded = opening.belowBalcony ? 1 - smoothstep(24, 54, elevation) : 1;
        const direct = facesSun * strength * shaded * 0.34;
        const diffuse = daylight * (opening.belowBalcony ? 0.2 : 0.27);
        return { map: opening.map, color: skyLight.map((v, i) => v * diffuse + sunColor[i] * direct) };
      }),
    ].filter(({ color }) => color[0] > 0.002);

    // very low sun would make endless shadows
    const angle = Math.max(2.5, elevation) * RADIANS;
    this.scene.renderer.setSun({
      direction: [heading[0] * Math.cos(angle), Math.sin(angle), heading[1] * Math.cos(angle)],
      color: scale(sunColor, strength * 1.15),
      ambient: mix(NIGHT_AMBIENT, DAY_AMBIENT, daylight),
    });
    this.scene.lightsChanged = true;
    this.scene.requestFrame();
  }

  /** Puts the glow in the background where the sun is, as seen from the camera. */
  positionSun() {
    const view = this.scene.renderer?.camera.view;
    if (!view || !this.sun?.daylight) return;
    const [headingX, headingZ] = this.sun.heading;
    const x = headingX * view.right[0] + headingZ * view.right[2];
    const y = headingX * view.up[0] + headingZ * view.up[2];
    const length = Math.hypot(x, y) || 1;
    const percent = (v) => `${((v / length) * 46).toFixed(1)}%`;
    this.$('.sun').style.transform = `translate(${percent(x)},${percent(-y)})`;
  }
}
