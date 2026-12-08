/**
 * Small props the dolls hold or use: pencil, mug, book, watering can, pan,
 * hammer, laptop, notebook. Same soft, rounded language as the dolls.
 */
import { forwardRef, useMemo } from 'react';
import * as THREE from 'three';
import { roundedBox, taperedTube } from './geom';
import { mat } from './materials';

const memo = new Map<string, unknown>();
function once<T>(key: string, make: () => T): T {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key) as T;
}

export function Pencil() {
  const g = once('pencil', () => {
    const body = new THREE.CylinderGeometry(0.0065, 0.0065, 0.075, 6);
    const tip = new THREE.ConeGeometry(0.0065, 0.016, 6);
    tip.translate(0, -0.0455, 0);
    const lead = new THREE.ConeGeometry(0.0022, 0.006, 6);
    lead.translate(0, -0.051, 0);
    const eraser = new THREE.CylinderGeometry(0.0066, 0.0066, 0.012, 10);
    eraser.translate(0, 0.043, 0);
    return { body, tip, lead, eraser };
  });
  return (
    <group rotation={[0.9, 0, 0.3]} position={[0, -0.005, 0.02]}>
      <mesh geometry={g.body} material={mat('lacquer', '#ffd166')} />
      <mesh geometry={g.tip} material={mat('wood', '#f2d2a9')} />
      <mesh geometry={g.lead} material={mat('plain', '#3b3436')} />
      <mesh geometry={g.eraser} material={mat('rubber', '#f59fb1')} />
    </group>
  );
}

export function MugProp({ color = '#fff8ec', steam = false }: { color?: string; steam?: boolean }) {
  const g = once('mug', () => {
    const body = new THREE.LatheGeometry(
      [new THREE.Vector2(0.0, 0), new THREE.Vector2(0.026, 0), new THREE.Vector2(0.03, 0.004), new THREE.Vector2(0.031, 0.044), new THREE.Vector2(0.027, 0.046), new THREE.Vector2(0.026, 0.008), new THREE.Vector2(0.0, 0.008)],
      28,
    );
    const handle = new THREE.TorusGeometry(0.014, 0.0045, 8, 20);
    handle.translate(0.031, 0.024, 0);
    const coffee = new THREE.CircleGeometry(0.026, 24);
    coffee.rotateX(-Math.PI / 2);
    coffee.translate(0, 0.036, 0);
    return { body, handle, coffee };
  });
  return (
    <group>
      <mesh geometry={g.body} material={mat('ceramic', color)} castShadow />
      <mesh geometry={g.handle} material={mat('ceramic', color)} />
      <mesh geometry={g.coffee} material={mat('lacquer', '#8a5a3c')} />
      {steam && <Steam />}
    </group>
  );
}

function Steam() {
  const g = once('steam', () =>
    taperedTube(
      [new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(0.01, 0.07, 0), new THREE.Vector3(-0.008, 0.09, 0), new THREE.Vector3(0.006, 0.11, 0)],
      (t) => 0.004 * Math.sin(Math.PI * t) + 0.0005,
      16,
      6,
    ),
  );
  const m = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45, depthWrite: false }), []);
  return <mesh geometry={g} material={m} />;
}

/** An open book, held at chest height. `flip` 0..1 animates a page turning. */
export const BookProp = forwardRef<THREE.Group, { color?: string }>(function BookProp({ color = '#8fb3d9' }, pageRef) {
  const g = once('book', () => {
    const cover = roundedBox(0.075, 0.1, 0.008, 0.004, 2);
    const pages = roundedBox(0.068, 0.094, 0.012, 0.004, 2);
    const page = new THREE.PlaneGeometry(0.066, 0.092);
    page.translate(0.033, 0, 0);
    return { cover, pages, page };
  });
  return (
    <group>
      {[1, -1].map((s) => (
        <group key={s} rotation={[0, s * 0.42, 0]}>
          <mesh geometry={g.cover} material={mat('cloth', color)} position={[s * 0.037, 0, -0.004]} />
          <mesh geometry={g.pages} material={mat('plain', '#fffaf0')} position={[s * 0.035, 0, 0.004]} />
        </group>
      ))}
      <group ref={pageRef} position={[0, 0, 0.012]}>
        <mesh geometry={g.page} material={mat('leaf', '#fffdf6')} />
      </group>
    </group>
  );
});

export function WateringCan() {
  const g = once('can', () => {
    const body = new THREE.CylinderGeometry(0.034, 0.038, 0.055, 20);
    const spout = taperedTube([new THREE.Vector3(0, -0.01, 0.03), new THREE.Vector3(0, 0.01, 0.06), new THREE.Vector3(0, 0.03, 0.085)], (t) => 0.007 + 0.003 * t, 12, 8);
    const handle = new THREE.TorusGeometry(0.025, 0.005, 8, 20, Math.PI);
    handle.rotateY(Math.PI / 2);
    handle.translate(0, 0.027, -0.005);
    return { body, spout, handle };
  });
  return (
    <group rotation={[1.1, 0, 0]} position={[0, -0.03, 0.01]}>
      <mesh geometry={g.body} material={mat('lacquer', '#7fc4b5')} castShadow />
      <mesh geometry={g.spout} material={mat('lacquer', '#7fc4b5')} />
      <mesh geometry={g.handle} material={mat('lacquer', '#5ea597')} />
    </group>
  );
}

export function Pan() {
  const g = once('pan', () => {
    const pan = new THREE.CylinderGeometry(0.05, 0.044, 0.016, 24);
    pan.translate(0, 0, 0.085);
    const handle = roundedBox(0.012, 0.01, 0.07, 0.004, 2);
    handle.translate(0, 0, 0.025);
    const egg = new THREE.SphereGeometry(0.022, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    egg.scale(1.2, 0.35, 1);
    egg.translate(0, 0.008, 0.085);
    const yolk = new THREE.SphereGeometry(0.01, 12, 8);
    yolk.translate(0, 0.012, 0.085);
    return { pan, handle, egg, yolk };
  });
  return (
    <group rotation={[1.35, 0, 0]}>
      <mesh geometry={g.pan} material={mat('lacquer', '#4d4a52')} castShadow />
      <mesh geometry={g.handle} material={mat('wood', '#b07a52')} />
      <mesh geometry={g.egg} material={mat('ceramic', '#ffffff')} />
      <mesh geometry={g.yolk} material={mat('ceramic', '#ffc93c')} />
    </group>
  );
}

export function Hammer() {
  const g = once('hammer', () => {
    const handle = new THREE.CylinderGeometry(0.007, 0.008, 0.08, 10);
    handle.rotateX(Math.PI / 2);
    handle.translate(0, 0, 0.03);
    const head = roundedBox(0.05, 0.022, 0.022, 0.007, 2);
    head.translate(0, 0, 0.07);
    return { handle, head };
  });
  return (
    <group rotation={[1.2, 0, 0]}>
      <mesh geometry={g.handle} material={mat('wood', '#c28b5e')} />
      <mesh geometry={g.head} material={mat('lacquer', '#7a8091')} castShadow />
    </group>
  );
}

/** Laptop for the table (sits on its surface, screen facing the user who sits on +z side → faces −z... rotate as needed). */
export function Laptop({ color = '#d8dee6', glow = '#bfe3ff' }: { color?: string; glow?: string }) {
  const g = once('laptop', () => {
    const base = roundedBox(0.15, 0.01, 0.1, 0.004, 2);
    base.translate(0, 0.005, 0);
    const keys = new THREE.PlaneGeometry(0.12, 0.05);
    keys.rotateX(-Math.PI / 2);
    keys.translate(0, 0.0105, 0.01);
    const lid = roundedBox(0.15, 0.1, 0.007, 0.004, 2);
    lid.translate(0, 0.05, 0);
    const screen = new THREE.PlaneGeometry(0.13, 0.082);
    screen.translate(0, 0.05, 0.0038);
    const logo = new THREE.CircleGeometry(0.008, 16);
    logo.rotateY(Math.PI);
    logo.translate(0, 0.055, -0.0038);
    return { base, keys, lid, screen, logo };
  });
  return (
    <group>
      <mesh geometry={g.base} material={mat('metal', color)} castShadow receiveShadow />
      <mesh geometry={g.keys} material={mat('plain', '#9aa3ad')} />
      <group position={[0, 0.008, -0.05]} rotation={[-0.32, 0, 0]}>
        <mesh geometry={g.lid} material={mat('metal', color)} castShadow />
        <mesh geometry={g.screen} material={mat('emissive', glow)} />
        <mesh geometry={g.logo} material={mat('shine', '#ffffff')} />
      </group>
    </group>
  );
}

export function NotebookProp({ color = '#f7a7bf' }: { color?: string }) {
  const g = once('notebook', () => {
    const cover = roundedBox(0.09, 0.008, 0.115, 0.003, 2);
    const paper = new THREE.PlaneGeometry(0.08, 0.105);
    paper.rotateX(-Math.PI / 2);
    paper.translate(0, 0.0045, 0);
    const lines: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const l = new THREE.PlaneGeometry(0.06 - (i === 5 ? 0.025 : 0), 0.0018);
      l.rotateX(-Math.PI / 2);
      l.translate(-0.005 - (i === 5 ? 0.012 : 0), 0.0047, -0.035 + i * 0.013);
      lines.push(l);
    }
    return { cover, paper, lines };
  });
  return (
    <group>
      <mesh geometry={g.cover} material={mat('cloth', color)} position={[0, 0.004, 0]} castShadow receiveShadow />
      <mesh geometry={g.paper} material={mat('plain', '#fffdf6')} position={[0, 0.004, 0]} />
      {g.lines.map((l, i) => (
        <mesh key={i} geometry={l} material={mat('plain', '#bcd3e8')} position={[0, 0.004, 0]} />
      ))}
    </group>
  );
}
