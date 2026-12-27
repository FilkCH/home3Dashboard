#version 300 es
precision highp float;
precision highp sampler2DShadow;

// Materials, see MATERIAL in engine/mesh.js
const float WOOD = 1.0;
const float TILE = 2.0;
const float DECKING = 3.0;
const float GROUND = 4.0;
const float GLASS = 5.0;
const float WALL_CAP = 6.0;
const float TINT = 8.0;
const float GLOWING = 9.0;

in vec3 vPosition;
in vec3 vNormal;
in vec3 vColor;
flat in float vMaterial;

uniform sampler2D uLightMap; // rgb = light on the floor grid, a = darkness near walls
uniform vec4 uGrid; // origin x, origin z, width, depth in metres
uniform sampler2DShadow uShadowMap;
uniform mat4 uSunMatrix;
uniform vec3 uSunDirection;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
uniform vec3 uEye;

out vec4 outColor;

bool is(float material) {
  return abs(vMaterial - material) < 0.5;
}

float random(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

vec3 toneMap(vec3 light, float exposure) {
  return pow(1.0 - exp(-light * exposure), vec3(0.4545));
}

// 1 = in the sun, 0 = in shadow
float sunVisibility(vec3 normal) {
  vec3 p = (uSunMatrix * vec4(vPosition + normal * 0.035, 1.0)).xyz * 0.5 + 0.5;
  if (min(p.x, p.y) < 0.0 || max(p.x, p.y) > 1.0) return 1.0;
  p.z = clamp(p.z - 0.0006, 0.0, 1.0);
  const vec2 d = vec2(0.0008, -0.0008);
  float sum = texture(uShadowMap, p) + texture(uShadowMap, vec3(p.xy + d.xx, p.z)) +
    texture(uShadowMap, vec3(p.xy + d.xy, p.z)) + texture(uShadowMap, vec3(p.xy + d.yx, p.z)) +
    texture(uShadowMap, vec3(p.xy + d.yy, p.z));
  // most places are fully in the sun or fully in shadow, only edges need all nine samples
  if (sum < 0.001 || sum > 4.999) return sum / 5.0;
  sum += texture(uShadowMap, vec3(p.x + d.x, p.yz)) + texture(uShadowMap, vec3(p.x + d.y, p.yz)) +
    texture(uShadowMap, vec3(p.x, p.y + d.x, p.z)) + texture(uShadowMap, vec3(p.x, p.y + d.y, p.z));
  return sum / 9.0;
}

// Planks, tiles and decking are drawn by formula, no image files needed
float floorPattern() {
  vec3 p = vPosition;
  if (is(WOOD)) {
    float row = floor(p.x / 0.18);
    float plank = floor((p.z + random(vec2(row, 3.0)) * 2.0) / 1.6);
    float edge = min(fract(p.x / 0.18), 1.0 - fract(p.x / 0.18)) * 0.18;
    float shade = 0.82 + 0.36 * random(vec2(row, plank));
    return shade * mix(0.72, 1.0, smoothstep(0.0, 0.008 + fwidth(p.x), edge));
  }
  if (is(TILE)) {
    vec2 g = abs(fract(p.xz / 0.6) - 0.5) * 0.6;
    float blur = fwidth(p.x) + fwidth(p.z);
    return mix(0.78, 1.0, smoothstep(0.0, 0.006 + blur, 0.3 - max(g.x, g.y)));
  }
  if (is(DECKING)) {
    float edge = abs(fract(p.z / 0.14) - 0.5) * 0.14;
    return mix(0.6, 1.0, smoothstep(0.0, 0.008 + fwidth(p.z), 0.07 - edge));
  }
  return 1.0;
}

void main() {
  vec3 normal = normalize(vNormal);

  if (is(GLOWING)) {
    float facing = 0.75 + 0.25 * max(dot(normal, normalize(uEye - vPosition)), 0.0);
    outColor = vec4(toneMap(vColor * facing, 1.0), 1.0);
    return;
  }

  vec4 lamps = texture(uLightMap, (vPosition.xz + normal.xz * 0.14 - uGrid.xy) / uGrid.zw);

  if (is(TINT)) {
    // only the brightness of the light counts, or a colored lamp would falsify the color
    float light = dot(uAmbient * 1.5 + lamps.rgb, vec3(0.3, 0.6, 0.1));
    float alpha = vNormal.y * 0.74;
    outColor = vec4(vColor * mix(0.62, 1.0, 1.0 - exp(-light * 3.0)) * alpha, alpha);
    return;
  }

  vec3 albedo = vColor * floorPattern();
  bool facesUp = normal.y >= 0.5;
  float occlusion = facesUp && vPosition.y < 0.06 ? 1.0 - 0.75 * lamps.a : 1.0;
  float heightFade = facesUp ? 1.0 : mix(1.15, 0.5, clamp(vPosition.y / 1.25, 0.0, 1.0));

  float skyFacing = max(dot(normal, normalize(vec3(-0.35, 0.8, 0.45))), 0.0);
  vec3 ambient = uAmbient * (0.45 + 0.55 * skyFacing * 1.4);

  vec3 sun = vec3(0.0);
  if (uSunColor.r > 0.002 && !is(GLASS) && !is(WALL_CAP)) {
    float sunFacing = dot(normal, uSunDirection);
    if (sunFacing > 0.0) sun = uSunColor * pow(sunFacing, 0.6) * sunVisibility(normal);
  }

  vec3 color = albedo * (ambient * occlusion * 1.5 + lamps.rgb * heightFade * mix(1.0, occlusion, 0.5) + sun);
  float alpha = 1.0;

  if (is(WALL_CAP)) color += albedo * uSunColor * 0.07;
  if (is(GROUND)) {
    float distance = length((vPosition.xz - vec2(5.5, -0.7)) / vec2(9.5, 11.5));
    alpha = smoothstep(1.0, 0.35, distance);
    color = albedo * (ambient * 0.55 + lamps.rgb * 0.5 + sun * 0.16);
  }
  if (is(GLASS)) {
    alpha = 0.16;
    color = vec3(0.10, 0.17, 0.24) + lamps.rgb * 0.25;
  }

  color = toneMap(color, 2.1);
  color += (random(gl_FragCoord.xy) - 0.5) / 200.0; // hides color banding
  outColor = vec4(color * alpha, alpha);
}
