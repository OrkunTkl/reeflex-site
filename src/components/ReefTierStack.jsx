import { useMemo, useEffect } from "react";
import * as THREE from "three";
import FouledMaterial from "../materials/FouledMaterial.jsx";
import { createStoneTexture } from "../materials/proceduralTextures.js";
import { CoralCluster } from "./ReefGrowth.jsx";
import { mulberry32 } from "../utils/corridor.js";

// 4 katlı, ortası boş (kamera içinden geçebilsin diye) halka platformlar.
// Alt iki kat bacakları kısa; kamera en üstteki sütunların arasından geçer.
const HOLE = 0.85; // ortadaki boşluğun yarıçapı (local)
const THICK = 0.16;
const TIERS = [
  { y: 0, radius: 2.7, lobes: 14, fouling: 1.2 },
  { y: 1.0, radius: 2.3, lobes: 12, fouling: 1.0 },
  { y: 2.1, radius: 1.95, lobes: 10, fouling: 0.85 },
  { y: 4.1, radius: 1.6, lobes: 9, fouling: 0.7 },
];

function ringDiscGeometry(radius, lobes) {
  const shape = new THREE.Shape();
  const steps = lobes * 8;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = radius * (1 + 0.08 * Math.sin(a * lobes));
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const hole = new THREE.Path();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const r = HOLE * (1 + 0.07 * Math.sin(a * 5 + radius));
    if (i === 0) hole.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else hole.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: THICK,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 32,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -THICK / 2, 0);
  return geo;
}

export default function ReefTierStack({ position = [0, 0, 0], scale = 1 }) {
  const discGeo = useMemo(
    () => TIERS.map((t) => ringDiscGeometry(t.radius, t.lobes)),
    [],
  );
  const supportGeo = useMemo(
    () => new THREE.CylinderGeometry(0.13, 0.16, 1.1, 10),
    [],
  );
  const stoneTexture = useMemo(() => createStoneTexture(), []);
  const supportTexture = useMemo(() => stoneTexture.clone(), [stoneTexture]);
  useEffect(() => {
    stoneTexture.repeat.set(0.7, 0.7);
    stoneTexture.needsUpdate = true;
    supportTexture.repeat.set(1, 2.5);
    supportTexture.needsUpdate = true;
  }, [stoneTexture, supportTexture]);
  useEffect(
    () => () => {
      discGeo.forEach((g) => g.dispose());
      supportGeo.dispose();
    },
    [discGeo, supportGeo],
  );

  const seed = Math.round(scale * 4001);

  // Ayaklar: alt boşlukta kamera çizgisinin (x ekseni) dışında kalan 4 kalın sütun,
  // üst katlarda düzensiz 4 ayak.
  const legs = useMemo(() => {
    const r = mulberry32(seed + 3);
    return TIERS.slice(0, -1).map((t, gi) => {
      const gap = TIERS[gi + 1].y - t.y - THICK;
      if (gi === 2) {
        const rad = TIERS[gi + 1].radius * 0.72;
        return [
          Math.PI / 2 - 0.55,
          Math.PI / 2 + 0.55,
          -Math.PI / 2 - 0.55,
          -Math.PI / 2 + 0.55,
        ].map((a, k) => ({
          x: Math.cos(a) * rad,
          z: Math.sin(a) * rad,
          gap,
          sx: 0.95 + r() * 0.25,
          sy: gap / 1.1,
          tx: (r() - 0.5) * 0.03,
          tz: (r() - 0.5) * 0.03,
        }));
      }
      const n = 4;
      const a0 = r() * Math.PI * 2;
      return Array.from({ length: n }, (_, k) => {
        const a = a0 + (k / n) * Math.PI * 2 + (r() - 0.5) * 0.5;
        const rad = TIERS[gi + 1].radius * (0.62 + r() * 0.15);
        return {
          x: Math.cos(a) * rad,
          z: Math.sin(a) * rad,
          gap,
          sx: 0.9 + r() * 0.45,
          sy: (gap / 1.1) * (0.97 + r() * 0.06),
          tx: (r() - 0.5) * 0.07,
          tz: (r() - 0.5) * 0.07,
        };
      });
    });
  }, [seed]);

  // Üzerinden / içinden çıkan canlılar
  const { sprout, shaft, drapes } = useMemo(() => {
    const r = mulberry32(seed + 9);
    const sprout = [];
    const shaft = [];
    const drapes = [];
    TIERS.forEach((t, ti) => {
      // üst yüzey: yoğun
      for (let k = 0; k < 16; k++) {
        const a = r() * Math.PI * 2;
        const R = HOLE + 0.25 + r() * (t.radius * 0.9 - HOLE - 0.25);
        sprout.push({
          position: [Math.cos(a) * R, t.y + 0.07, Math.sin(a) * R],
          radius: 0.12,
          chance: 0.6,
          scale: [0.35, 0.85],
        });
      }
      // ortadaki boşluğun kenarından yukarı doğru yosun/mercan
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + r() * 0.4;
        const R = HOLE + 0.12;
        sprout.push({
          position: [Math.cos(a) * R, t.y + 0.07, Math.sin(a) * R],
          normal: [Math.cos(a), 0, Math.sin(a)],
          radius: 0.05,
          chance: 0.7,
          kinds: ["weed", "coral", "sponge"],
          scale: [0.3, 0.7],
        });
      }
      // dış kenardan taşan yosunlar
      for (let k = 0; k < 8; k++) {
        const a = r() * Math.PI * 2;
        const R = t.radius * (0.95 + r() * 0.04);
        sprout.push({
          position: [Math.cos(a) * R, t.y + 0.05, Math.sin(a) * R],
          normal: [Math.cos(a), 0, Math.sin(a)],
          radius: 0.05,
          chance: 0.6,
          kinds: ["weed", "crust"],
          scale: [0.3, 0.7],
        });
      }
      // alttan sarkan yosun
      for (let k = 0; k < 12; k++) {
        const a = r() * Math.PI * 2;
        const R = HOLE + 0.2 + r() * (t.radius * 0.95 - HOLE - 0.2);
        drapes.push({
          position: [Math.cos(a) * R, t.y - 0.05, Math.sin(a) * R],
          down: true,
          kinds: ["weed"],
          radius: 0.06,
          chance: ti === 1 ? 0.5 : 0.65,
          scale: [0.25, 0.6],
        });
      }
    });
    // dip: kumun üstünde yapının çevresi
    for (let k = 0; k < 18; k++) {
      const a = r() * Math.PI * 2;
      const R = TIERS[0].radius * (0.9 + r() * 0.5);
      sprout.push({
        position: [Math.cos(a) * R, -0.04, Math.sin(a) * R],
        radius: 0.25,
        chance: 0.65,
        scale: [0.4, 0.95],
      });
    }
    // dip: ortadaki boşlukta yukarı uzanan yosun (kamera geçişini kapatmayacak boyda)
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + r() * 0.5;
      const R = 0.25 + r() * 0.5;
      shaft.push({
        position: [Math.cos(a) * R, -0.02, Math.sin(a) * R],
        radius: 0.1,
        chance: 0.85,
        kinds: ["weed", "coral"],
        scale: [0.35, 0.65],
      });
    }
    return { sprout, shaft, drapes };
  }, [seed]);

  return (
    <group position={position} scale={scale}>
      {/* sığ kum yığını, ortası açık */}
      <mesh
        position={[0, -0.08, 0]}
        scale={[TIERS[0].radius * 1.15, 0.16, TIERS[0].radius * 1.15]}
        receiveShadow
      >
        <sphereGeometry args={[1, 12, 6]} />
        <meshStandardMaterial color="#cabf8a" roughness={1} />
      </mesh>
      {TIERS.map((t, i) => (
        <group key={i} position={[0, t.y, 0]}>
          <mesh geometry={discGeo[i]} castShadow receiveShadow>
            <FouledMaterial
              texture={stoneTexture}
              color="#b0a890"
              roughness={0.95}
              foul={{
                base: -1.5,
                height: 3,
                seed: i * 7.1 + scale * 10,
                strength: t.fouling,
                freq: 2.2,
                up: 1.6,
              }}
            />
          </mesh>
          {i < TIERS.length - 1 &&
            legs[i].map((l, k) => (
              <mesh
                key={k}
                geometry={supportGeo}
                position={[l.x, l.gap / 2 + THICK / 2, l.z]}
                rotation={[l.tx, 0, l.tz]}
                scale={[l.sx, l.sy, l.sx]}
                castShadow
              >
                <FouledMaterial
                  texture={supportTexture}
                  color="#a39c86"
                  roughness={0.95}
                  foul={{
                    base: -0.55,
                    height: 1.1,
                    seed: i * 11 + k * 3.7,
                    strength: t.fouling,
                    freq: 4,
                    up: 0.6,
                  }}
                />
              </mesh>
            ))}
        </group>
      ))}
      <CoralCluster anchors={sprout} seed={seed} />
      <CoralCluster anchors={shaft} seed={seed + 1} />
      <CoralCluster anchors={drapes} seed={seed + 2} />
    </group>
  );
}
