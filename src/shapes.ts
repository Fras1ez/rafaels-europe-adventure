import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ramp = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 195, 195, 195, 255, 255, 255, 255, 255]), 3, 1);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export const gradient = ramp;
export const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, shadowSide: THREE.FrontSide });
export const toonMap = (map: THREE.Texture) =>
  new THREE.MeshToonMaterial({ map, gradientMap: ramp, transparent: true });
/** Soft light for the photo faces, so no hard shadow runs across them */
const softRamp = new THREE.DataTexture(new Uint8Array([188, 188, 188, 255, 228, 228, 228, 255, 255, 255, 255, 255]), 3, 1);
softRamp.minFilter = softRamp.magFilter = THREE.LinearFilter;
softRamp.needsUpdate = true;
export const toonHead = (map: THREE.Texture) => // mostly self-lit, so the photo keeps its brightness and gets only a hint of shade
  new THREE.MeshToonMaterial({ map, gradientMap: softRamp, color: new THREE.Color().setScalar(0.32), emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.68 });
export const ink = new THREE.MeshBasicMaterial({ color: '#22142e', side: THREE.BackSide });

/** Collects coloured shapes and merges them into one mesh with an ink outline (few draw calls). */
export class Shapes {
  private parts: THREE.BufferGeometry[] = [];
  private outline: THREE.BufferGeometry[] = [];
  base = new THREE.Matrix4();
  /** Switches outlines for new shapes on or off; thin parts never get one */
  ink = true;
  constructor(private inkWidth = 0) {}
  get empty() { return !this.parts.length; }

  add(geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, scale?: [number, number, number]) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (scale) g.scale(...scale);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z).premultiply(this.base);
    if (this.inkWidth && this.ink) {
      const o = g.clone(), w = this.inkWidth;
      o.computeBoundingBox();
      const s = o.boundingBox!.getSize(new THREE.Vector3()), mid = o.boundingBox!.getCenter(new THREE.Vector3());
      if (Math.min(s.x, s.y, s.z) >= 0.03)
      o.translate(-mid.x, -mid.y, -mid.z).scale(1 + w / s.x, 1 + w / s.y, 1 + w / s.z).translate(mid.x, mid.y, mid.z);
      this.outline.push(o.applyMatrix4(m));
    }
    this.parts.push(g.applyMatrix4(m));
    return this;
  }
  box(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
  }
  cyl(r1: number, r2: number, h: number, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 12) {
    return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, x, y, z, rx, ry, rz);
  }
  ball(r: number, color: string, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    return this.add(new THREE.SphereGeometry(r, 16, 12), color, x, y, z, 0, 0, 0, [sx, sy, sz]);
  }
  /** Coarse ball with few triangles, for leaves and snow */
  lump(r: number, color: string, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) {
    return this.add(new THREE.IcosahedronGeometry(r, 1), color, x, y, z, 0, 0, 0, [sx, sy, sz]);
  }
  mesh(): THREE.Mesh {
    const m = new THREE.Mesh(mergeGeometries(this.parts), toon);
    m.castShadow = m.receiveShadow = true;
    if (this.outline.length) m.add(new THREE.Mesh(mergeGeometries(this.outline), ink));
    return m;
  }
}
