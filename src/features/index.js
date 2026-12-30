import { AdGuard } from './adguard/adguard.js';
import { AirView } from './air-view/air-view.js';
import { Alarm } from './alarm/alarm.js';
import { Arrange } from './arrange/arrange.js';
import { Cats } from './cats/cats.js';
import { Climate } from './climate/climate.js';
import { Clock } from './clock/clock.js';
import { Corner } from './corner/corner.js';
import { Daylight } from './daylight/daylight.js';
import { Details } from './details/details.js';
import { Gestures } from './gestures/gestures.js';
import { Idle } from './idle/idle.js';
import { Kiosk } from './kiosk/kiosk.js';
import { Labels } from './labels/labels.js';
import { Lights } from './lights/lights.js';
import { Media } from './media/media.js';
import { Night } from './night/night.js';
import { RoomPanel } from './room-panel/room-panel.js';
import { Server } from './server/server.js';
import { SunMoon } from './sun-moon/sun-moon.js';
import { SunPath } from './sun-path/sun-path.js';
import { Toolbar } from './toolbar/toolbar.js';
import { Trending } from './trending/trending.js';
import { Tv } from './tv/tv.js';
import { Viewport } from './viewport/viewport.js';
import { Weather } from './weather/weather.js';
import { WeatherEffects } from './weather-effects/weather-effects.js';
import { Widgets } from './widgets/widgets.js';

/**
 * All features by name. The name is how others reach them: this.card.climate
 * They start, update and tick in this order.
 */
export const FEATURES = {
  labels: Labels,
  toolbar: Toolbar,
  gestures: Gestures,
  widgets: Widgets,
  climate: Climate,
  airView: AirView,
  roomPanel: RoomPanel,
  weather: Weather,
  daylight: Daylight,
  sunMoon: SunMoon,
  weatherEffects: WeatherEffects,
  night: Night,
  corner: Corner,
  sunPath: SunPath,
  server: Server,
  alarm: Alarm,
  media: Media,
  tv: Tv,
  trending: Trending,
  cats: Cats,
  adguard: AdGuard,
  lights: Lights,
  clock: Clock,
  arrange: Arrange,
  details: Details,
  idle: Idle,
  viewport: Viewport,
  kiosk: Kiosk,
};
