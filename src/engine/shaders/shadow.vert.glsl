#version 300 es
layout(location = 0) in vec3 position;
uniform mat4 uSunMatrix;

void main() {
  gl_Position = uSunMatrix * vec4(position, 1.0);
}
