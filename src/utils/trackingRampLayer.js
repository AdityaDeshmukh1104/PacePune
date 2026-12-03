import maplibregl from 'maplibre-gl';
import { slopeStrip } from './trackingBridges.js';

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const detail = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(detail);
  }
  return shader;
}

export function createTrackingRampLayer() {
  let mesh = null;
  let pending = false;
  let buffer;
  let program;
  let position;
  let color;
  let uniform;
  let count = 0;
  return {
    id: 'tracking-sloped-bridges',
    type: 'custom',
    renderingMode: '3d',
    onAdd(_map, gl) {
      const vertex = compile(gl, gl.VERTEX_SHADER, `
        attribute vec3 position;
        attribute vec3 color;
        uniform mat4 matrix;
        varying vec3 shade;
        void main() {
          gl_Position = matrix * vec4(position, 1.0);
          shade = color;
        }`);
      const fragment = compile(gl, gl.FRAGMENT_SHADER, `
        precision mediump float;
        varying vec3 shade;
        void main() { gl_FragColor = vec4(shade, 1.0); }`);
      program = gl.createProgram();
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const detail = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        program = null;
        throw new Error(detail);
      }
      position = gl.getAttribLocation(program, 'position');
      color = gl.getAttribLocation(program, 'color');
      uniform = gl.getUniformLocation(program, 'matrix');
      buffer = gl.createBuffer();
      pending = true;
    },
    setMesh(next) {
      mesh = next;
      pending = true;
    },
    render(gl, matrix) {
      if (!program || !mesh) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      if (pending) {
        gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
        count = mesh.vertices.length / 6;
        pending = false;
      }
      if (!count) return;
      // Translate in double precision before sending the matrix and small local offsets to WebGL.
      const translated = new Float32Array(matrix);
      const { x, y } = mesh.anchor;
      for (let i = 0; i < 4; i++) translated[12 + i] = matrix[12 + i] + matrix[i] * x + matrix[4 + i] * y;
      gl.useProgram(program);
      gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(uniform, false, translated);
      gl.enableVertexAttribArray(position);
      gl.enableVertexAttribArray(color);
      gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(color, 3, gl.FLOAT, false, 24, 12);
      gl.drawArrays(gl.TRIANGLES, 0, count);
      gl.disableVertexAttribArray(position);
      gl.disableVertexAttribArray(color);
    },
    onRemove(_map, gl) {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      buffer = null;
      program = null;
    }
  };
}

export function createRampMeshBuilder(origin, unproject) {
  const convert = (coords, height) => maplibregl.MercatorCoordinate.fromLngLat(coords, height);
  const anchor = convert(origin, 0);
  const vertices = [];
  const surface = (nodes, left, right, color, thickness, lift, taper) => {
    const rgb = color.slice(1).match(/../g).map((value) => parseInt(value, 16) / 255);
    const pieces = slopeStrip(nodes, left, right, thickness, lift, taper);
    for (const [index, piece] of pieces.entries()) {
      const shade = thickness && index % 2 ? .79 : 1;
      for (const [x, y, height] of piece) {
        const p = convert(unproject(x, y), height);
        vertices.push(p.x - anchor.x, p.y - anchor.y, p.z, ...rgb.map((channel) => channel * shade));
      }
    }
  };
  return { surface, finish: () => ({ anchor, vertices: new Float32Array(vertices) }) };
}
