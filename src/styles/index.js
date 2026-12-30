import base from './base.css?inline';
import controls from './controls.css?inline';
import clock from '../features/clock/clock.css?inline';
import weather from '../features/weather/weather.css?inline';
import widgets from '../features/widgets/widgets.css?inline';
import labels from '../features/labels/labels.css?inline';
import toolbar from '../features/toolbar/toolbar.css?inline';
import airView from '../features/air-view/air-view.css?inline';
import adguard from '../features/adguard/adguard.css?inline';
import media from '../features/media/media.css?inline';
import corner from '../features/corner/corner.css?inline';
import sunPath from '../features/sun-path/sun-path.css?inline';
import server from '../features/server/server.css?inline';
import daylight from '../features/daylight/daylight.css?inline';
import sunMoon from '../features/sun-moon/sun-moon.css?inline';
import weatherEffects from '../features/weather-effects/weather-effects.css?inline';
import roomPanel from '../features/room-panel/room-panel.css?inline';
import details from '../features/details/details.css?inline';
import trending from '../features/trending/trending.css?inline';
import arrange from '../features/arrange/arrange.css?inline';
import night from '../features/night/night.css?inline';
import alarm from '../features/alarm/alarm.css?inline';

/** All styles of the card. Later files win over earlier ones. */
export default [
  base,
  controls,
  clock,
  weather,
  widgets,
  labels,
  toolbar,
  airView,
  adguard,
  media,
  corner,
  sunPath,
  server,
  daylight,
  sunMoon,
  weatherEffects,
  roomPanel,
  arrange,
  details,
  trending,
  night,
  alarm,
].join('\n');
