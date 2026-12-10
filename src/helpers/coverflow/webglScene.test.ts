import { describe, expect, it } from "vitest";
import {
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  mat4TransformY,
  pickCoverByRay,
  type PickableCover,
  type SceneCamera,
} from "@/helpers/coverflow/webglScene";

describe("webglScene math and analytical ray picking", () => {
  const camera: SceneCamera = {
    fovDeg: 40,
    aspect: 16 / 9,
    near: 0.1,
    far: 40,
    eyeX: 0,
    eyeY: 0,
    eyeZ: 6.5,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
  };

  it("produces standard column-major perspective and view-model transforms", () => {
    const proj = mat4Perspective(new Float32Array(16), 40, 16 / 9, 0.1, 40);
    const view = mat4LookAt(new Float32Array(16), 0, 0, 6.5, 0, 0, 0);
    const model = mat4TransformY(new Float32Array(16), 0, 0, 0.55, 0, 1.08, 1.08, 1.08);
    const mv = mat4Multiply(new Float32Array(16), view, model);

    // Center point (0,0,0,1) maps to view z = -(6.5 - 0.55) = -5.95
    expect(mv[14]).toBeCloseTo(-5.95, 4);
    expect(proj[11]).toBe(-1);
    expect(proj[0]).toBeGreaterThan(1.5);
  });

  it("picks the nearest intersected cover box and ignores background clicks", () => {
    const covers: PickableCover[] = [
      { albumIndex: 0, x: -2.2, y: 0, z: -1.1, rotationY: 1.047, scale: 0.9 },
      { albumIndex: 1, x: 0, y: 0, z: 0.55, rotationY: 0, scale: 1.08 },
      { albumIndex: 2, x: 2.2, y: 0, z: -1.1, rotationY: -1.047, scale: 0.9 },
    ];

    expect(pickCoverByRay(0, 0, camera, covers, 2.2, 0.02)).toBe(1);
    expect(pickCoverByRay(0.55, 0, camera, covers, 2.2, 0.02)).toBe(2);
    expect(pickCoverByRay(-0.55, 0, camera, covers, 2.2, 0.02)).toBe(0);
    expect(pickCoverByRay(0.95, 0.95, camera, covers, 2.2, 0.02)).toBeNull();
  });

  it("respects depth sorting when tilted covers overlap along a ray", () => {
    const covers: PickableCover[] = [
      { albumIndex: 4, x: 0.4, y: 0, z: -1.1, rotationY: -0.9, scale: 0.9 },
      { albumIndex: 5, x: 0, y: 0, z: 0.55, rotationY: 0, scale: 1.08 },
    ];

    expect(pickCoverByRay(0.08, 0, camera, covers, 2.2, 0.02)).toBe(5);
  });
});
