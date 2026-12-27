#version 300 es
layout(location = 0) in vec3 position;
uniform mat4 uMatrix;

void main() {
  gl_Position = uMatrix * vec4(position, 1.0);
}
