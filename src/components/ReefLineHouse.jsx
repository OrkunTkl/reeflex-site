import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import CausticMaterial from "../effect/caustic/CausticMaterial.jsx";
import { createStoneTexture } from "../materials/proceduralTextures.js";
import { CoralCluster } from "./ReefGrowth.jsx";
import { mulberry32 } from "../utils/corridor.js";

const BURIED = 0.7;
const RAILS = [0.36, 0.84]; // halat yükseklikleri (height oranı)

const bumps = (x, y, z) =>
  Math.sin(x * 37 + y * 11) * Math.sin(z * 41 - y * 17) * 0.6 +
  Math.sin(y * 29 + x * 13 + z * 19) * 0.4;

// Yüzeyi aşınmış, hafif düzensiz direk
function pileGeometry(height) {
  const h = height + BURIED;
  const g = new THREE.CylinderGeometry(0.11, 0.145, h, 32, 48);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const k = 1 + bumps(x, y, z) * 0.09 + Math.sin(y * 7) * 0.025;
    p.setXYZ(i, x * k, y, z * k);
  }
  g.computeVertexNormals();
  g.translate(0, height / 2 - BURIED / 2, 0);
  return g;
}

// Direkler arasında hafifçe sarkan, iki kollu bükülü halat
function ropeGeometry(xs, y) {
  const strands = [];
  for (let s = 0; s < 2; s++) {
    const points = [];
    for (let i = 0; i < xs.length - 1; i++) {
      for (let j = 0; j <= 40; j++) {
        if (j === 40 && i < xs.length - 2) continue;
        const t = j / 40;
        const x = THREE.MathUtils.lerp(xs[i], xs[i + 1], t);
        const turn = x * 38 + s * Math.PI;
        points.push(
          new THREE.Vector3(
            x,
            y - Math.sin(t * Math.PI) * 0.09 + Math.sin(turn) * 0.014,
            0.12 + Math.cos(turn) * 0.014,
          ),
        );
      }
    }
    const curve = new THREE.CatmullRomCurve3(points);
    strands.push(new THREE.TubeGeometry(curve, points.length * 2, 0.018, 7));
  }
  // her direkte halat sargısı
  const wraps = xs.flatMap((x) =>
    [-0.035, 0, 0.035].map((dy) => {
      const w = new THREE.TorusGeometry(0.135, 0.019, 7, 24);
      w.rotateX(Math.PI / 2);
      w.translate(x, y + dy, 0);
      return w;
    }),
  );
  return mergeGeometries([...strands, ...wraps]);
}

function rockGeometry() {
  const g = new THREE.IcosahedronGeometry(0.13, 3);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + bumps(v.x * 0.5, v.y * 0.5, v.z * 0.5) * 0.3);
    p.setXYZ(i, v.x, v.y * 0.6, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// Direk yüzeyine tutunan midye ve deniz kabukluları (altta yoğun)
function Growth({ xs, height }) {
  const ref = useRef();
  const count = xs.length * 70;
  const geo = useMemo(
    () => new THREE.CylinderGeometry(0.35, 1, 0.9, 9, 1, true),
    [],
  );
  useLayoutEffect(() => {
    const rand = mulberry32(911);
    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const color = new THREE.Color();
    const palette = ["#4f5b3a", "#7d6a52", "#9a8f7a", "#3e4a44", "#8a5a4a"];
    for (let i = 0; i < count; i++) {
      const x = xs[i % xs.length];
      const a = rand() * Math.PI * 2;
      const y = rand() * rand() * height * 0.95;
      const r = 0.14 - (y / height) * 0.03;
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      dummy.position.set(x + out.x * r, y, out.z * r);
      dummy.quaternion.setFromUnitVectors(up, out);
      dummy.scale.setScalar(0.01 + rand() * 0.022);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
      ref.current.setColorAt(
        i,
        color.set(palette[Math.floor(rand() * palette.length)]),
      );
    }
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
  }, [xs, height, count]);
  return (
    <instancedMesh
      ref={ref}
      args={[geo, undefined, count]}
      frustumCulled={false}
    >
      <meshStandardMaterial roughness={0.95} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

export default function ReefLineHouse({
  position = [0, 0, 0],
  length = 8,
  piles = 9,
  height = 3,
}) {
  const stone = useMemo(() => {
    const t = createStoneTexture();
    t.repeat.set(2, 6);
    return t;
  }, []);
  const xs = useMemo(
    () =>
      Array.from(
        { length: piles },
        (_, i) => (i / (piles - 1)) * length - length / 2,
      ),
    [piles, length],
  );
  const pile = useMemo(() => pileGeometry(height), [height]);
  const rock = useMemo(rockGeometry, []);
  const ropes = useMemo(
    () => RAILS.map((k) => ropeGeometry(xs, height * k)),
    [xs, height],
  );
  useEffect(
    () => () => [pile, rock, ...ropes].forEach((g) => g.dispose()),
    [pile, rock, ropes],
  );

  const anchors = useMemo(
    () =>
      xs.map((x) => ({ position: [x, 0.05, 0], radius: 0.24, yJitter: 0.1 })),
    [xs],
  );

  return (
    <group position={position}>
      {xs.map((x, i) => (
        <group key={i} position={[x, 0, 0]}>
          <mesh
            geometry={pile}
            rotation={[0, i * 1.9, Math.sin(i * 2.3) * 0.025]}
            castShadow
            receiveShadow
          >
            <CausticMaterial texture={stone} color="#8d8069" roughness={1} />
          </mesh>
          {/* tabandaki taşlar */}
          {[0, 1, 2, 3, 4].map((n) => {
            const a = n * 1.35 + i;
            return (
              <mesh
                key={n}
                geometry={rock}
                position={[Math.cos(a) * 0.2, 0.02, Math.sin(a) * 0.2]}
                rotation={[0, a * 2, 0]}
                scale={0.6 + ((n * 7 + i * 3) % 5) * 0.18}
              >
                <CausticMaterial
                  texture={stone}
                  color="#9c9076"
                  roughness={1}
                />
              </mesh>
            );
          })}
        </group>
      ))}
      {ropes.map((g, i) => (
        <mesh key={i} geometry={g} castShadow>
          <CausticMaterial texture={stone} color="#b39a6b" roughness={1} />
        </mesh>
      ))}
      <Growth xs={xs} height={height} />
      <CoralCluster
        anchors={anchors}
        seed={Math.round(length * 97 + piles)}
        perAnchor={1}
        scaleRange={[0.1, 0.2]}
      />
    </group>
  );
}
