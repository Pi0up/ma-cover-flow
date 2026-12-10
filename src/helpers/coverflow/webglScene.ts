/**
 * Minimal dependency-free WebGL2 math, geometry, shader, and analytical ray-picking
 * helpers for the Cover Flow 3D stage (replacing Three.js runtime overhead).
 */

export interface SceneCamera {
  fovDeg: number;
  aspect: number;
  near: number;
  far: number;
  eyeX: number;
  eyeY: number;
  eyeZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
}

export interface PickableCover {
  albumIndex: number;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  scale: number;
}

export interface UniformLocations {
  projectionMatrix: WebGLUniformLocation | null;
  modelViewMatrix: WebGLUniformLocation | null;
  [name: string]: WebGLUniformLocation | null;
}

export interface CompiledProgram {
  program: WebGLProgram;
  aPosition: number;
  aUv: number;
  uniforms: UniformLocations;
}

/**
 * Column-major perspective projection matrix matching Three.js PerspectiveCamera.
 */
export function mat4Perspective(
  out: Float32Array,
  fovDeg: number,
  aspect: number,
  near: number,
  far: number,
): Float32Array {
  const safeAspect = aspect > 0 ? aspect : 1;
  const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
  const nf = 1 / (near - far);

  out[0] = f / safeAspect;
  out[1] = 0;
  out[2] = 0;
  out[3] = 0;
  out[4] = 0;
  out[5] = f;
  out[6] = 0;
  out[7] = 0;
  out[8] = 0;
  out[9] = 0;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[12] = 0;
  out[13] = 0;
  out[14] = 2 * far * near * nf;
  out[15] = 0;
  return out;
}

/**
 * Column-major view matrix looking from `eye` to `target` with world up `(0, 1, 0)`.
 */
export function mat4LookAt(
  out: Float32Array,
  eyeX: number,
  eyeY: number,
  eyeZ: number,
  targetX: number,
  targetY: number,
  targetZ: number,
): Float32Array {
  let zx = eyeX - targetX;
  let zy = eyeY - targetY;
  let zz = eyeZ - targetZ;
  let zLen = Math.hypot(zx, zy, zz);
  if (zLen < 1e-8) {
    zz = 1;
    zLen = 1;
  }
  zx /= zLen;
  zy /= zLen;
  zz /= zLen;

  // right = normalize(up × z), with up = (0, 1, 0) => (zz, 0, -zx)
  let xx = zz;
  let xy = 0;
  let xz = -zx;
  let xLen = Math.hypot(xx, xz);
  if (xLen < 1e-8) {
    xx = 1;
    xy = 0;
    xz = 0;
    xLen = 1;
  } else {
    xx /= xLen;
    xz /= xLen;
  }

  // up' = z × x
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  out[0] = xx;
  out[1] = yx;
  out[2] = zx;
  out[3] = 0;
  out[4] = xy;
  out[5] = yy;
  out[6] = zy;
  out[7] = 0;
  out[8] = xz;
  out[9] = yz;
  out[10] = zz;
  out[11] = 0;
  out[12] = -(xx * eyeX + xy * eyeY + xz * eyeZ);
  out[13] = -(yx * eyeX + yy * eyeY + yz * eyeZ);
  out[14] = -(zx * eyeX + zy * eyeY + zz * eyeZ);
  out[15] = 1;
  return out;
}

/**
 * Computes `out = T(x, y, z) * Ry(rotY) * S(sx, sy, sz)` directly without intermediates.
 */
export function mat4TransformY(
  out: Float32Array,
  x: number,
  y: number,
  z: number,
  rotY: number,
  sx: number,
  sy: number,
  sz: number,
): Float32Array {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);

  out[0] = c * sx;
  out[1] = 0;
  out[2] = -s * sx;
  out[3] = 0;

  out[4] = 0;
  out[5] = sy;
  out[6] = 0;
  out[7] = 0;

  out[8] = s * sz;
  out[9] = 0;
  out[10] = c * sz;
  out[11] = 0;

  out[12] = x;
  out[13] = y;
  out[14] = z;
  out[15] = 1;
  return out;
}

/**
 * Column-major 4x4 matrix product `out = a * b` (aliasing `out` with `a` or `b` is NOT allowed).
 */
export function mat4Multiply(out: Float32Array, a: Float32Array, b: Float32Array): Float32Array {
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

/**
 * Analytical ray-OBB intersection picking against visible album cover boxes.
 * Matches Three.js Raycaster against `BoxGeometry(coverSize, coverSize, coverThickness)`
 * without allocating geometry or raycaster arrays per pointer event.
 */
export function pickCoverByRay(
  ndcX: number,
  ndcY: number,
  camera: SceneCamera,
  covers: readonly PickableCover[],
  coverSize: number,
  coverThickness: number,
): number | null {
  if (covers.length === 0) return null;

  // Orthonormal camera basis in world space (matching mat4LookAt)
  let fx = camera.targetX - camera.eyeX;
  let fy = camera.targetY - camera.eyeY;
  let fz = camera.targetZ - camera.eyeZ;
  const fLen = Math.hypot(fx, fy, fz);
  if (fLen < 1e-8) return null;
  fx /= fLen;
  fy /= fLen;
  fz /= fLen;

  // right = normalize(forward × (0, 1, 0)) = (-fz, 0, fx)
  let rx = -fz;
  let ry = 0;
  let rz = fx;
  const rLen = Math.hypot(rx, rz);
  if (rLen < 1e-8) {
    rx = 1;
    ry = 0;
    rz = 0;
  } else {
    rx /= rLen;
    rz /= rLen;
  }

  // up = right × forward
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;

  const tanHalfFov = Math.tan((camera.fovDeg * Math.PI) / 360);
  const halfHeight = tanHalfFov;
  const halfWidth = tanHalfFov * (camera.aspect > 0 ? camera.aspect : 1);

  const dxWorld = fx + rx * (ndcX * halfWidth) + ux * (ndcY * halfHeight);
  const dyWorld = fy + ry * (ndcX * halfWidth) + uy * (ndcY * halfHeight);
  const dzWorld = fz + rz * (ndcX * halfWidth) + uz * (ndcY * halfHeight);
  const dLen = Math.hypot(dxWorld, dyWorld, dzWorld);
  const rdx = dxWorld / dLen;
  const rdy = dyWorld / dLen;
  const rdz = dzWorld / dLen;

  const halfXY = coverSize * 0.5;
  const halfZ = coverThickness * 0.5;

  let bestDistance = Infinity;
  let bestAlbumIndex: number | null = null;

  for (let i = 0; i < covers.length; i++) {
    const cover = covers[i];
    if (cover.scale <= 0) continue;

    const invScale = 1 / cover.scale;
    const oxW = (camera.eyeX - cover.x) * invScale;
    const oyW = (camera.eyeY - cover.y) * invScale;
    const ozW = (camera.eyeZ - cover.z) * invScale;

    // Rotate ray origin & direction into cover's local frame by -rotationY
    const c = Math.cos(cover.rotationY);
    const s = Math.sin(cover.rotationY);

    const ox = c * oxW - s * ozW;
    const oy = oyW;
    const oz = s * oxW + c * ozW;

    const dx = c * rdx - s * rdz;
    const dy = rdy;
    const dz = s * rdx + c * rdz;

    // Slab intersection along X, Y, Z axes
    let tMin = 0;
    let tMax = Infinity;

    if (Math.abs(dx) < 1e-8) {
      if (ox < -halfXY || ox > halfXY) continue;
    } else {
      const invD = 1 / dx;
      let t1 = (-halfXY - ox) * invD;
      let t2 = (halfXY - ox) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }

    if (Math.abs(dy) < 1e-8) {
      if (oy < -halfXY || oy > halfXY) continue;
    } else {
      const invD = 1 / dy;
      let t1 = (-halfXY - oy) * invD;
      let t2 = (halfXY - oy) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }

    if (Math.abs(dz) < 1e-8) {
      if (oz < -halfZ || oz > halfZ) continue;
    } else {
      const invD = 1 / dz;
      let t1 = (-halfZ - oz) * invD;
      let t2 = (halfZ - oz) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }

    // `t` scales with world distance because `d` had unit length and `o` was divided by `scale`
    const worldDist = tMin * cover.scale;
    if (worldDist >= camera.near && worldDist <= camera.far && worldDist < bestDistance) {
      bestDistance = worldDist;
      bestAlbumIndex = cover.albumIndex;
    }
  }

  return bestAlbumIndex;
}

export function compileShaderProgram(
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string,
  uniformNames: readonly string[],
): CompiledProgram {
  const vert = compileShader(gl, gl.VERTEX_SHADER, `precision highp float;\n${vertexSource}`);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, `precision highp float;\n${fragmentSource}`);

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    throw new Error("Failed to allocate WebGL program");
  }

  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program) || "Unknown link error";
    gl.deleteProgram(program);
    throw new Error(`WebGL program link failed: ${info}`);
  }

  const uniforms: UniformLocations = {
    projectionMatrix: gl.getUniformLocation(program, "projectionMatrix"),
    modelViewMatrix: gl.getUniformLocation(program, "modelViewMatrix"),
  };
  for (const name of uniformNames) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }

  return {
    program,
    aPosition: gl.getAttribLocation(program, "position"),
    aUv: gl.getAttribLocation(program, "uv"),
    uniforms,
  };
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error("Failed to allocate WebGL shader");
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || "Unknown shader error";
    gl.deleteShader(shader);
    throw new Error(`WebGL shader compile failed: ${info}`);
  }
  return shader;
}

export interface StaticMeshVao {
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  ebo: WebGLBuffer;
  indexCount: number;
}

function createInterleavedVao(
  gl: WebGL2RenderingContext,
  vertices: Float32Array,
  indices: Uint16Array,
  positionLoc: number,
  uvLoc: number,
): StaticMeshVao {
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const ebo = gl.createBuffer();
  if (!vao || !vbo || !ebo) {
    throw new Error("Failed to allocate WebGL vertex buffers");
  }

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

  const stride = 5 * 4;
  if (positionLoc >= 0) {
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 3, gl.FLOAT, false, stride, 0);
  }
  if (uvLoc >= 0) {
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, stride, 3 * 4);
  }

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  return { vao, vbo, ebo, indexCount: indices.length };
}

/**
 * Unit XY quad (`[-0.5, 0.5] × [-0.5, 0.5]`, `z = 0`) shared across reflections and discs.
 */
export function createUnitQuadVao(
  gl: WebGL2RenderingContext,
  positionLoc: number,
  uvLoc: number,
): StaticMeshVao {
  // prettier-ignore
  const vertices = new Float32Array([
    -0.5, -0.5, 0, 0, 0,
     0.5, -0.5, 0, 1, 0,
     0.5,  0.5, 0, 1, 1,
    -0.5,  0.5, 0, 0, 1,
  ]);
  const indices = new Uint16Array([0, 1, 2, 0, 2, 3]);
  return createInterleavedVao(gl, vertices, indices, positionLoc, uvLoc);
}

/**
 * Front artwork face + separate 5-face cardstock edge VAO matching `BoxGeometry(size, size, thickness)`.
 */
export function createCoverBoxVaos(
  gl: WebGL2RenderingContext,
  size: number,
  thickness: number,
  frontPosLoc: number,
  frontUvLoc: number,
  spinePosLoc: number,
  spineUvLoc: number,
): { front: StaticMeshVao; spine: StaticMeshVao } {
  const hx = size * 0.5;
  const hy = size * 0.5;
  const hz = thickness * 0.5;

  // Front face (+Z)
  // prettier-ignore
  const frontVerts = new Float32Array([
    -hx, -hy, hz, 0, 0,
     hx, -hy, hz, 1, 0,
     hx,  hy, hz, 1, 1,
    -hx,  hy, hz, 0, 1,
  ]);
  const frontIndices = new Uint16Array([0, 1, 2, 0, 2, 3]);
  const front = createInterleavedVao(gl, frontVerts, frontIndices, frontPosLoc, frontUvLoc);

  // Remaining 5 sleeve edge/back faces (+X, -X, +Y, -Y, -Z) with outward CCW winding
  // prettier-ignore
  const spineVerts = new Float32Array([
    // +X (right edge)
     hx, -hy,  hz, 0, 0,
     hx, -hy, -hz, 1, 0,
     hx,  hy, -hz, 1, 1,
     hx,  hy,  hz, 0, 1,
    // -X (spine)
    -hx, -hy, -hz, 0, 0,
    -hx, -hy,  hz, 1, 0,
    -hx,  hy,  hz, 1, 1,
    -hx,  hy, -hz, 0, 1,
    // +Y (top edge)
    -hx,  hy,  hz, 0, 0,
     hx,  hy,  hz, 1, 0,
     hx,  hy, -hz, 1, 1,
    -hx,  hy, -hz, 0, 1,
    // -Y (bottom edge)
    -hx, -hy, -hz, 0, 0,
     hx, -hy, -hz, 1, 0,
     hx, -hy,  hz, 1, 1,
    -hx, -hy,  hz, 0, 1,
    // -Z (back face)
     hx, -hy, -hz, 0, 0,
    -hx, -hy, -hz, 1, 0,
    -hx,  hy, -hz, 1, 1,
     hx,  hy, -hz, 0, 1,
  ]);

  const spineIndices = new Uint16Array(5 * 6);
  for (let face = 0; face < 5; face++) {
    const v = face * 4;
    const o = face * 6;
    spineIndices[o] = v;
    spineIndices[o + 1] = v + 1;
    spineIndices[o + 2] = v + 2;
    spineIndices[o + 3] = v;
    spineIndices[o + 4] = v + 2;
    spineIndices[o + 5] = v + 3;
  }

  const spine = createInterleavedVao(gl, spineVerts, spineIndices, spinePosLoc, spineUvLoc);
  return { front, spine };
}

export function uploadSrgbTexture(
  gl: WebGL2RenderingContext,
  source: HTMLImageElement | HTMLCanvasElement,
  generateMipmaps: boolean,
  maxAnisotropy: number,
  anisoExt: EXT_texture_filter_anisotropic | null,
): WebGLTexture | null {
  const texture = gl.createTexture();
  if (!texture) return null;

  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  if (generateMipmaps) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (anisoExt && maxAnisotropy > 1) {
      gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAnisotropy);
    }
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }

  gl.bindTexture(gl.TEXTURE_2D, null);
  return texture;
}

export function disposeMeshVao(gl: WebGL2RenderingContext, mesh: StaticMeshVao | null): void {
  if (!mesh) return;
  gl.deleteVertexArray(mesh.vao);
  gl.deleteBuffer(mesh.vbo);
  gl.deleteBuffer(mesh.ebo);
}
