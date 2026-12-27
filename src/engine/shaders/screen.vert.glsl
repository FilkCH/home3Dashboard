#version 300 es
layout(location = 0) in vec3 position;
layout(location = 1) in vec2 picturePosition;

uniform mat4 uViewProjection;

out vec2 vPicturePosition;

void main() {
  vPicturePosition = picturePosition;
  gl_Position = uViewProjection * vec4(position, 1.0);
}
