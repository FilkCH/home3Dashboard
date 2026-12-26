import vertexSource from './shaders/shadow.vert.glsl?raw';
import fragmentSource from './shaders/shadow.frag.glsl?raw';
import { SHADOW_BOUNDS } from '#apartment';
import { createProgram, setTextureParameters } from './webgl.js';

const SIZE = 2048;

/** Depth picture of the home as seen from the sun. Redrawn only when the sun or furniture moves. */
export class ShadowMap {
  /** @param {WebGL2RenderingContext} gl */
  constructor(gl) {
    this.gl = gl;
    this.matrix = null;
    this.program = createProgram(gl, vertexSource, fragmentSource);
    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SIZE, SIZE);
    setTextureParameters(gl);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.texture, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  invalidate() {
    this.matrix = null;
  }

  /** @param {number[]} direction unit vector towards the sun @param {() => void} drawCasters */
  update(direction, drawCasters) {
    if (this.matrix) return;
    const { gl } = this;
    this.matrix = sunMatrix(direction);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, SIZE, SIZE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.program, 'uSunMatrix'), false, this.matrix);
    drawCasters();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}

/** Orthographic view from the sun, fitted around the home. */
function sunMatrix(d) {
  const length = Math.hypot(d[0], d[2]);
  const right = [d[2] / length, 0, -d[0] / length];
  const up = [d[1] * right[2], d[2] * right[0] - d[0] * right[2], -d[1] * right[0]];
  const rows = [right, up, d.map((v) => -v)].map((axis) => {
    let min = Infinity;
    let max = -Infinity;
    for (const x of SHADOW_BOUNDS.x)
      for (const y of SHADOW_BOUNDS.y)
        for (const z of SHADOW_BOUNDS.z) {
          const v = axis[0] * x + axis[1] * y + axis[2] * z;
          min = Math.min(min, v);
          max = Math.max(max, v);
        }
    const scale = 2 / (max - min);
    return [...axis.map((v) => v * scale), -1 - min * scale];
  });
  return new Float32Array([0, 1, 2, 3].flatMap((i) => [rows[0][i], rows[1][i], rows[2][i], i === 3 ? 1 : 0]));
}
