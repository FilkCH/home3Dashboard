const RADIANS = Math.PI / 180;

/** Days since 1 January 2000, noon. @param {number} time milliseconds since 1970 */
export const daysSince2000 = (time) => time / 864e5 + 2440587.5 - 2451545;

/** Position of the sun on its yearly path, in degrees. */
export function sunLongitude(days) {
  const anomaly = (357.528 + 0.9856003 * days) * RADIANS;
  return 280.46 + 0.9856474 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly);
}

/**
 * Position of the sun, accurate to a fraction of a degree.
 * Low-precision formula of the Astronomical Almanac.
 * @param {number} time milliseconds since 1970
 * @returns {{ elevation: number, azimuth: number }} degrees; azimuth 0 = north, 90 = east
 */
export function sunPosition(time, latitude, longitude) {
  const days = daysSince2000(time);
  const eclipticLongitude = sunLongitude(days) * RADIANS;
  const tilt = 23.439 * RADIANS;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(eclipticLongitude));
  const rightAscension = Math.atan2(
    Math.cos(tilt) * Math.sin(eclipticLongitude),
    Math.cos(eclipticLongitude),
  );
  const siderealDegrees = (18.697374558 + 24.06570982441908 * days) * 15;
  const hourAngle = (siderealDegrees + longitude) * RADIANS - rightAscension;
  const phi = latitude * RADIANS;
  const elevation = Math.asin(
    Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.cos(hourAngle),
  );
  const azimuth = Math.atan2(
    -Math.sin(hourAngle) * Math.cos(declination),
    Math.sin(declination) * Math.cos(phi) - Math.cos(declination) * Math.sin(phi) * Math.cos(hourAngle),
  );
  return { elevation: elevation / RADIANS, azimuth: (azimuth / RADIANS + 360) % 360 };
}
