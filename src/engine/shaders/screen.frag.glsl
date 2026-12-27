#version 300 es
precision highp float;

in vec2 vPicturePosition;
uniform sampler2D uPicture;
out vec4 outColor;

// The TV shines by itself, so neither lamps nor the sun change its picture
void main() {
  outColor = vec4(texture(uPicture, vPicturePosition).rgb, 1.0);
}
