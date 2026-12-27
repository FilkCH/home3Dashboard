import { SLABS, MODEL_HEIGHT } from '#apartment';
import surfaceVertex from './shaders/surface.vert.glsl?raw';
import surfaceFragment from './shaders/surface.frag.glsl?raw';
import depthVertex from './shaders/depth.vert.glsl?raw';
import depthFragment from './shaders/depth.frag.glsl?raw';
import screenVertex from './shaders/screen.vert.glsl?raw';
import screenFragment from './shaders/screen.frag.glsl?raw';
import glowVertex from './shaders/glow.vert.glsl?raw';
import glowFragment from './shaders/glow.frag.glsl?raw';
import { Camera } from './camera.js';
import { GRID, WALL_DARKNESS } from './light-grid.js';
import { buildGlass, buildHouse, buildSunBlockers } from './models/house.js';
import { ShadowMap } from './shadow-map.js';
import { createProgram, setTextureParameters } from './webgl.js';

const NIGHT_AMBIENT = [0.055, 0.085, 0.13];
/** Vertex layouts: [number of floats, byte offset] per attribute. */
const SURFACE_LAYOUT = {
  floats: 10,
  attributes: [
    [3, 0],
    [3, 12],
    [3, 24],
    [1, 36],
  ],
};
const GLOW_LAYOUT = {
  floats: 9,
  attributes: [
    [3, 0],
    [2, 12],
    [4, 20],
  ],
};
const SCREEN_LAYOUT = {
  floats: 5,
  attributes: [
    [3, 0],
    [2, 12],
  ],
};
/** These never change, so they are rebuilt from the floor plan after a lost WebGL context. */
const FIXED_MODELS = { house: buildHouse, glass: buildGlass, sunBlockers: buildSunBlockers };

/** Everything that hides what is behind it. */
const SOLID_MODELS = ['house', 'furniture', 'lamps'];

/** Draws the home with WebGL 2. Knows nothing about Home Assistant. */
export class Renderer {
  /** @param {HTMLCanvasElement} canvas @param {number} maxPixelRatio */
  constructor(canvas, maxPixelRatio) {
    this.canvas = canvas;
    this.maxPixelRatio = maxPixelRatio;
    this.gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    if (!this.gl) throw new Error('WebGL 2 is not available');
    this.camera = new Camera(
      SLABS.flatMap(([x0, z0, x1, z1]) =>
        [
          [x0, z0],
          [x1, z0],
          [x1, z1],
          [x0, z1],
        ].flatMap(([x, z]) => [
          [x, 0, z],
          [x, MODEL_HEIGHT, z],
        ]),
      ),
    );
    this.sun = { direction: [0, 1, 0], color: [0, 0, 0], ambient: NIGHT_AMBIENT };
    this.lightData = new Float32Array(GRID.width * GRID.depth * 4);
    /** last data of changeable models, to restore them after a lost context */
    this.models = {};
    /** what the TV shows, null = switched off */
    this.screenPicture = null;
    this.init();
  }

  /** Creates all GPU resources. Called again when the browser restores a lost context. */
  init() {
    const { gl } = this;
    this.buffers = {};
    this.surfaceProgram = createProgram(gl, surfaceVertex, surfaceFragment);
    this.depthProgram = createProgram(gl, depthVertex, depthFragment);
    this.screenProgram = createProgram(gl, screenVertex, screenFragment);
    this.glowProgram = createProgram(gl, glowVertex, glowFragment);
    this.shadowMap = new ShadowMap(gl);
    this.lightTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.lightTexture);
    setTextureParameters(gl);
    this.screenTexture = gl.createTexture();
    this.setScreenPicture(this.screenPicture);
    for (const [name, build] of Object.entries(FIXED_MODELS)) this.#upload(name, build(), SURFACE_LAYOUT);
    for (const [name, model] of Object.entries(this.models)) this.#upload(name, model.vertices, model.layout);
    this.setLights();
  }

  /** @param {'furniture' | 'lamps' | 'tints'} name @param {number[]} vertices */
  setModel(name, vertices) {
    this.models[name] = { vertices, layout: SURFACE_LAYOUT };
    this.#upload(name, vertices, SURFACE_LAYOUT);
    if (name === 'furniture') this.shadowMap.invalidate();
  }

  setGlow(vertices) {
    this.models.glow = { vertices, layout: GLOW_LAYOUT };
    this.#upload('glow', vertices, GLOW_LAYOUT);
  }

  setScreen(vertices) {
    this.models.screen = { vertices, layout: SCREEN_LAYOUT };
    this.#upload('screen', vertices, SCREEN_LAYOUT);
  }

  /** @param {HTMLCanvasElement | null} picture null switches the TV off */
  setScreenPicture(picture) {
    const { gl } = this;
    this.screenPicture = picture;
    if (!picture) return;
    gl.bindTexture(gl.TEXTURE_2D, this.screenTexture);
    setTextureParameters(gl);
    // the TV is small on the map; without smaller copies its picture would flicker while turning
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  #upload(name, vertices, layout) {
    const { gl } = this;
    let buffer = this.buffers[name];
    if (!buffer) {
      buffer = this.buffers[name] = { array: gl.createVertexArray(), data: gl.createBuffer() };
      gl.bindVertexArray(buffer.array);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer.data);
      layout.attributes.forEach(([size, offset], i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, layout.floats * 4, offset);
      });
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer.data);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.DYNAMIC_DRAW);
    buffer.count = vertices.length / layout.floats;
  }

  /**
   * Adds up all light sources on the floor grid.
   * @param {{ map: Float32Array, color: number[] }[]} [lights] without: keep the last ones
   */
  setLights(lights) {
    const { gl, lightData } = this;
    const cells = GRID.width * GRID.depth;
    if (lights) {
      lightData.fill(0);
      for (const { map, color } of lights) {
        const [r, g, b] = color;
        if (!map || r + g + b < 0.002) continue;
        for (let i = 0, j = 0; i < cells; i++, j += 4) {
          const amount = map[i];
          if (!amount) continue;
          lightData[j] += amount * r;
          lightData[j + 1] += amount * g;
          lightData[j + 2] += amount * b;
        }
      }
    }
    for (let i = 0, j = 3; i < cells; i++, j += 4) lightData[j] = WALL_DARKNESS[i];
    gl.bindTexture(gl.TEXTURE_2D, this.lightTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, GRID.width, GRID.depth, 0, gl.RGBA, gl.FLOAT, lightData);
  }

  /** @param {{ direction: number[], color: number[], ambient: number[] }} sun */
  setSun(sun) {
    this.sun = sun;
    this.shadowMap.invalidate();
  }

  draw() {
    const { gl, canvas, camera, sun } = this;
    if (gl.isContextLost()) return;
    const ratio = Math.min(this.maxPixelRatio, window.devicePixelRatio || 1);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    camera.update(canvas.clientWidth, canvas.clientHeight);

    const sunny = sun.color[0] > 0.002;
    if (sunny)
      this.shadowMap.update(sun.direction, () => {
        this.#drawModel('sunBlockers');
        this.#drawModel('furniture');
      });

    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.#drawDepth();
    if (this.screenPicture) this.#drawScreen();
    this.#useSurfaceProgram(sunny);
    for (const name of SOLID_MODELS) this.#drawModel(name);
    gl.depthMask(false);
    this.#drawModel('tints');
    this.#drawModel('glass');
    this.#useGlowProgram();
    this.#drawModel('glow');
    gl.depthMask(true);
    gl.bindVertexArray(null);
  }

  /**
   * Only finds out which surface is in front. Light and shadows are then calculated once per pixel,
   * not also for everything hidden behind walls.
   */
  #drawDepth() {
    const { gl, camera } = this;
    gl.useProgram(this.depthProgram);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.depthProgram, 'uMatrix'), false, camera.matrix);
    gl.colorMask(false, false, false, false);
    // slightly further away, so that the surfaces themselves still pass when they are drawn
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 2);
    for (const name of SOLID_MODELS) this.#drawModel(name);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.colorMask(true, true, true, true);
  }

  #useSurfaceProgram(sunny) {
    const { gl, camera, sun } = this;
    const uniform = (name) => gl.getUniformLocation(this.surfaceProgram, name);
    gl.useProgram(this.surfaceProgram);
    gl.uniformMatrix4fv(uniform('uViewProjection'), false, camera.matrix);
    gl.uniform3fv(uniform('uEye'), camera.view.eye);
    gl.uniform4f(uniform('uGrid'), GRID.x, GRID.z, GRID.width * GRID.cell, GRID.depth * GRID.cell);
    gl.uniform3fv(uniform('uSunDirection'), sun.direction);
    gl.uniform3fv(uniform('uSunColor'), sun.color);
    gl.uniform3fv(uniform('uAmbient'), sun.ambient);
    if (sunny) gl.uniformMatrix4fv(uniform('uSunMatrix'), false, this.shadowMap.matrix);
    gl.uniform1i(uniform('uLightMap'), 0);
    gl.uniform1i(uniform('uShadowMap'), 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowMap.texture);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.lightTexture);
  }

  #drawScreen() {
    const { gl, camera } = this;
    const uniform = (name) => gl.getUniformLocation(this.screenProgram, name);
    gl.useProgram(this.screenProgram);
    gl.uniformMatrix4fv(uniform('uViewProjection'), false, camera.matrix);
    gl.uniform1i(uniform('uPicture'), 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.screenTexture);
    this.#drawModel('screen');
  }

  #useGlowProgram() {
    const { gl, camera } = this;
    const uniform = (name) => gl.getUniformLocation(this.glowProgram, name);
    gl.useProgram(this.glowProgram);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    gl.uniformMatrix4fv(uniform('uViewProjection'), false, camera.matrix);
    gl.uniform3fv(uniform('uRight'), camera.view.right);
    gl.uniform3fv(uniform('uUp'), camera.view.up);
    gl.uniform3fv(uniform('uEye'), camera.view.eye);
  }

  #drawModel(name) {
    const buffer = this.buffers[name];
    if (!buffer?.count) return;
    this.gl.bindVertexArray(buffer.array);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, buffer.count);
  }
}
