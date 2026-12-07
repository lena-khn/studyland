/**
 * Shared materials for the doll family. Everything is a satin vinyl / soft
 * fabric look: a little clearcoat, gentle sheen, no harsh speculars.
 * Materials are cached by kind + colour so a room full of dolls shares them.
 */
import * as THREE from 'three';

export type MatKind = 'skin' | 'hair' | 'cloth' | 'knit' | 'eye' | 'lacquer' | 'shine' | 'plain' | 'rubber' | 'wood' | 'ceramic' | 'metal' | 'glass' | 'leaf' | 'emissive';

const cache = new Map<string, THREE.Material>();

export function mat(kind: MatKind, color: string): THREE.Material {
  const key = `${kind}:${color}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = new THREE.Color(color);
  let m: THREE.Material;
  switch (kind) {
    case 'skin':
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.52, clearcoat: 0.18, clearcoatRoughness: 0.5, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffd6c8') });
      break;
    case 'hair':
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.28, sheen: 0.2, sheenColor: c.clone().offsetHSL(0, 0, 0.2) });
      break;
    case 'cloth':
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.78, sheen: 0.7, sheenRoughness: 0.55, sheenColor: c.clone().offsetHSL(0, -0.1, 0.18) });
      break;
    case 'knit':
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.92, sheen: 1, sheenRoughness: 0.4, sheenColor: c.clone().offsetHSL(0, -0.15, 0.22) });
      break;
    case 'eye':
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06 });
      break;
    case 'lacquer':
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 });
      break;
    case 'shine':
      m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
      break;
    case 'rubber':
      m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 });
      break;
    case 'wood':
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.45 });
      break;
    case 'ceramic':
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.15 });
      break;
    case 'metal':
      m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.75 });
      break;
    case 'glass':
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.05, transmission: 0.9, thickness: 0.02, transparent: true, opacity: 0.35 });
      break;
    case 'leaf':
      m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.5, sheen: 0.4, sheenColor: c.clone().offsetHSL(0, 0, 0.2), side: THREE.DoubleSide });
      break;
    case 'emissive':
      m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.4, roughness: 0.6 });
      break;
    default:
      m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
  }
  cache.set(key, m);
  return m;
}

/** A soft radial blush texture (shared). */
let blushTex: THREE.Texture | null = null;
export function blushTexture() {
  if (blushTex) return blushTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.7)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  blushTex = new THREE.CanvasTexture(c);
  blushTex.colorSpace = THREE.SRGBColorSpace;
  return blushTex;
}

/** Darken/lighten helper for derived tones (inner ear, lips, shoe soles). */
export function shade(hex: string, dl: number, ds = 0) {
  return '#' + new THREE.Color(hex).offsetHSL(0, ds, dl).getHexString();
}

export function mix(a: string, b: string, t: number) {
  return '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
}
