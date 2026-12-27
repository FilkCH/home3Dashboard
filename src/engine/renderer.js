import { SLABS, MODEL_HEIGHT } from '#apartment';
import surfaceVertex from './shaders/surface.vert.glsl?raw';
import surfaceFragment from './shaders/surface.frag.glsl?raw';
import depthVertex from './shaders/depth.vert.glsl?raw';
import depthFragment from './shaders/depth.frag.glsl?raw';
import screenVertex from './shaders/screen.vert.glsl?raw';
import screenFragment from './shaders/screen.frag.glsl?raw';
import glowVertex from './shaders/glow.vert.glsl?raw';
import glowFragment from './shaders/glow.frag.glsl?raw';
import { around, joinOverlapping } from './areas.js';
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
const SOLID_MODELS = ['house', 'furniture', 'lamps', 'cats'];
/** Space around moving things in pixels, for smooth edges. */
const AREA_MARGIN = 3;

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
      // drawMoving() only draws small areas again, everything else has to stay
      preserveDrawingBuffer: true,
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
    /** boxes around things that move by themselves: [x0, y0, z0, x1, y1, z1] in metres */
    this.movingBounds = [];
    /** where they are in the picture now: [x0, y0, x1, y1] in pixels, null = nothing drawn yet */
    this.drawnAreas = null;
    this.init();
  }

  /** Creates all GPU resources. Called again when the browser restores a lost context. */
  init() {
    const { gl } = this;
    this.buffers = {};
    this.drawnAreas = null;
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

  /** @param {'furniture' | 'lamps' | 'tints' | 'cats' | 'catShadows'} name @param {ArrayLike<number>} vertices */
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
    const { gl, canvas, camera } = this;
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

    this.#updateShadows();
    gl.viewport(0, 0, width, height);
    this.#paint();
    this.drawnAreas = this.movingBounds.map((bounds) => this.#areaOf(bounds));
  }

  /**
   * Draws only where something moved by itself, exactly like draw() but for a fraction of the work.
   * Camera, light and home must be the same as in the last full picture.
   */
  drawMoving() {
    const { gl, canvas } = this;
    if (gl.isContextLost()) return;
    if (!this.drawnAreas) {
      this.draw();
      return;
    }
    const before = this.drawnAreas;
    this.drawnAreas = this.movingBounds.map((bounds) => this.#areaOf(bounds));
    const count = Math.max(before.length, this.drawnAreas.length);
    const changed = Array.from({ length: count }, (_, i) => [before[i], this.drawnAreas[i]]).map(([a, b]) =>
      a && b ? around(a, b) : a || b,
    );
    this.#updateShadows();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.enable(gl.SCISSOR_TEST);
    for (const [x0, y0, x1, y1] of joinOverlapping(changed)) {
      gl.scissor(x0, y0, x1 - x0, y1 - y0);
      this.#paint();
    }
    gl.disable(gl.SCISSOR_TEST);
  }

  /** The part of the picture that a box covers, with y going up as WebGL counts. */
  #areaOf([x0, y0, z0, x1, y1, z1]) {
    const { canvas, camera } = this;
    const ratio = canvas.width / camera.width;
    const area = [Infinity, Infinity, -Infinity, -Infinity];
    for (const x of [x0, x1])
      for (const y of [y0, y1])
        for (const z of [z0, z1]) {
          const [left, top] = camera.project(x, y, z).map((v) => v * ratio);
          area[0] = Math.min(area[0], left);
          area[1] = Math.min(area[1], canvas.height - top);
          area[2] = Math.max(area[2], left);
          area[3] = Math.max(area[3], canvas.height - top);
        }
    const inside = (v, size) => Math.max(0, Math.min(size, v));
    return [
      inside(Math.floor(area[0]) - AREA_MARGIN, canvas.width),
      inside(Math.floor(area[1]) - AREA_MARGIN, canvas.height),
      inside(Math.ceil(area[2]) + AREA_MARGIN, canvas.width),
      inside(Math.ceil(area[3]) + AREA_MARGIN, canvas.height),
    ];
  }

  get #sunny() {
    return this.sun.color[0] > 0.002;
  }

  #updateShadows() {
    if (this.#sunny)
      this.shadowMap.update(this.sun.direction, () => {
        this.#drawModel('sunBlockers');
        this.#drawModel('furniture');
      });
  }

  /** Draws everything, inside the scissor area if there is one. */
  #paint() {
    const { gl } = this;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.#drawDepth();
    if (this.screenPicture) this.#drawScreen();
    this.#useSurfaceProgram();
    for (const name of SOLID_MODELS) this.#drawModel(name);
    gl.depthMask(false);
    this.#drawModel('tints');
    this.#drawModel('catShadows');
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

  #useSurfaceProgram() {
    const { gl, camera, sun } = this;
    const uniform = (name) => gl.getUniformLocation(this.surfaceProgram, name);
    gl.useProgram(this.surfaceProgram);
    gl.uniformMatrix4fv(uniform('uViewProjection'), false, camera.matrix);
    gl.uniform3fv(uniform('uEye'), camera.view.eye);
    gl.uniform4f(uniform('uGrid'), GRID.x, GRID.z, GRID.width * GRID.cell, GRID.depth * GRID.cell);
    gl.uniform3fv(uniform('uSunDirection'), sun.direction);
    gl.uniform3fv(uniform('uSunColor'), sun.color);
    gl.uniform3fv(uniform('uAmbient'), sun.ambient);
    if (this.#sunny) gl.uniformMatrix4fv(uniform('uSunMatrix'), false, this.shadowMap.matrix);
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
