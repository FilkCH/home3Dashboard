#version 300 es
precision highp float;

in vec2 vCorner;
in vec3 vColor;
out vec4 outColor;

void main() {
  float d = length(vCorner);
  float glow = exp(-d * d * 5.0) * (1.0 - smoothstep(0.7, 1.0, d));
  outColor = vec4(vColor * glow, 0.0);
}
