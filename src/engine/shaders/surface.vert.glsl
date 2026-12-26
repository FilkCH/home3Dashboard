#version 300 es
layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normal;
layout(location = 2) in vec3 color;
layout(location = 3) in float material;

uniform mat4 uViewProjection;

out vec3 vPosition;
out vec3 vNormal;
out vec3 vColor;
flat out float vMaterial;

void main() {
  vPosition = position;
  vNormal = normal;
  vColor = color;
  vMaterial = material;
  gl_Position = uViewProjection * vec4(position, 1.0);
}
