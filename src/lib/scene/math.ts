// Dependency-free, strict-typed vector/matrix math for the Blueprint Neon scene.
//
// This module intentionally avoids gl-matrix (not an installed dependency) and
// uses fixed-length tuple types so the codebase stays compatible with
// `noUncheckedIndexedAccess` (tuple index access is never `undefined`).
//
// All matrices are column-major to match `gl.uniformMatrix4fv(loc, false, ...)`.

export type Vec3 = readonly [number, number, number];

export type Mat4 = readonly [
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
];

export function vec3(x: number, y: number, z: number): Vec3 {
  return [x, y, z];
}

export function subtract(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function length(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

export function normalize(a: Vec3): Vec3 {
  const len = length(a);
  if (len === 0) {
    return [0, 0, 0];
  }
  return [a[0] / len, a[1] / len, a[2] / len];
}

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function distance(a: Vec3, b: Vec3): number {
  return length(subtract(a, b));
}

/** Smoothstep-style ease for camera choreography (no GSAP dependency). */
export function easeInOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

export function perspective(fovYRad: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovYRad / 2);
  const nf = 1 / (near - far);
  return [
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ];
}

export function lookAt(eye: Vec3, center: Vec3, up: Vec3): Mat4 {
  const z = normalize(subtract(eye, center));
  const x = normalize(cross(up, z));
  const y = cross(z, x);
  return [
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
  ];
}

/** Column-major matrix multiply: returns a * b. */
export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out: number[] = new Array(16).fill(0);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) {
        sum += (a[k * 4 + row] as number) * (b[col * 4 + k] as number);
      }
      out[col * 4 + row] = sum;
    }
  }
  return [
    out[0] as number, out[1] as number, out[2] as number, out[3] as number,
    out[4] as number, out[5] as number, out[6] as number, out[7] as number,
    out[8] as number, out[9] as number, out[10] as number, out[11] as number,
    out[12] as number, out[13] as number, out[14] as number, out[15] as number,
  ];
}

export function toFloat32Array(m: Mat4): Float32Array {
  return Float32Array.from(m);
}

export type ProjectedPoint = {
  /** Screen x in CSS pixels. */
  x: number;
  /** Screen y in CSS pixels. */
  y: number;
  /** Normalized depth used for sorting/occlusion fade. */
  depth: number;
  /** True when the point lies in front of the camera and inside the frustum. */
  visible: boolean;
};

/**
 * Project a world-space point to screen pixels using a column-major view-projection
 * matrix. Used to anchor accessible HTML hotspots over the WebGL canvas.
 */
export function projectPoint(
  point: Vec3,
  viewProjection: Mat4,
  width: number,
  height: number,
): ProjectedPoint {
  const x = point[0];
  const y = point[1];
  const z = point[2];

  const clipX = viewProjection[0] * x + viewProjection[4] * y + viewProjection[8] * z + viewProjection[12];
  const clipY = viewProjection[1] * x + viewProjection[5] * y + viewProjection[9] * z + viewProjection[13];
  const clipZ = viewProjection[2] * x + viewProjection[6] * y + viewProjection[10] * z + viewProjection[14];
  const clipW = viewProjection[3] * x + viewProjection[7] * y + viewProjection[11] * z + viewProjection[15];

  if (clipW <= 0) {
    return { x: 0, y: 0, depth: 1, visible: false };
  }

  const ndcX = clipX / clipW;
  const ndcY = clipY / clipW;
  const ndcZ = clipZ / clipW;

  const screenX = (ndcX * 0.5 + 0.5) * width;
  const screenY = (1 - (ndcY * 0.5 + 0.5)) * height;
  const visible = ndcX >= -1.2 && ndcX <= 1.2 && ndcY >= -1.2 && ndcY <= 1.2 && ndcZ <= 1;

  return { x: screenX, y: screenY, depth: ndcZ, visible };
}
