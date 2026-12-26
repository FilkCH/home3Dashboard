#version 300 es
layout(location = 0) in vec3 center;
layout(location = 1) in vec2 corner;
layout(location = 2) in vec4 colorAndSize;

uniform mat4 uViewProjection;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uEye;

out vec2 vCorner;
out vec3 vColor;

void main() {
  vCorner = corner;
  vColor = colorAndSize.rgb;
  vec3 world = center + (uRight * corner.x + uUp * corner.y) * colorAndSize.a;
  world += normalize(uEye - center) * 0.35; // in front of the lamp body
  gl_Position = uViewProjection * vec4(world, 1.0);
}
