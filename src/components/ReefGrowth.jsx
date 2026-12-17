import { useMemo, useRef, useEffect, useLayoutEffect } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mulberry32 } from "../utils/corridor.js";

// Resif yapılarının üzerine yerleşen canlılar — tamamen kodla üretilir
// (GLTF yok, hepsi InstancedMesh). Artık her yerde aynı mercan yok:
//   coral  : dallı (3 renk), beyin (2 renk), plaka mercan
//   sponge : tüp sünger (2 renk), yumrulu sünger
//   weed   : yosun öbeği (4 renk, rüzgârda sallanır)
//   crust  : midye/barnacle ve yosun kümeleri
// Her anchor'da canlı çıkması ZORUNLU değil (chance), çıkarsa türü/boyu/rengi
// rastgele (seed'e bağlı, her render'da aynı).

const UP = new THREE.Vector3(0, 1, 0);

function paint(geo, from, to, height, rand) {
  const a = new THREE.Color(from);
  const b = new THREE.Color(to);
  const c = new THREE.Color();
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = THREE.MathUtils.clamp(pos.getY(i) / height, 0, 1);
    c.copy(a)
      .lerp(b, k)
      .multiplyScalar(0.85 + rand() * 0.3);
    c.toArray(colors, i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}

function seaweedTuft(seed, from, to) {
  const rand = mulberry32(seed);
  const blades = [];
  for (let n = 0; n < 8; n++) {
    const h = 0.4 + rand() * 0.9;
    const w = 0.05 + rand() * 0.07;
    const geo = new THREE.PlaneGeometry(1, 1, 3, 14);
    const pos = geo.attributes.position;
    const lean = 0.1 + rand() * 0.4;
    const twist = (rand() - 0.5) * 3;
    const phase = rand() * 6;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i);
      const v = pos.getY(i) + 0.5;
      const width = w * Math.pow(Math.sin(Math.PI * (0.12 + v * 0.86)), 0.7);
      const ruffle = Math.sin(v * 16 + phase) * 0.025 * Math.abs(u) * 2;
      const x = u * width;
      const angle = twist * v;
      pos.setXYZ(
        i,
        x * Math.cos(angle) + Math.sin(v * 5 + phase) * 0.06 * v,
        v * h,
        x * Math.sin(angle) + lean * v * v + ruffle,
      );
    }
    geo.computeVertexNormals();
    geo.rotateY(rand() * Math.PI * 2);
    geo.translate((rand() - 0.5) * 0.25, 0, (rand() - 0.5) * 0.25);
    blades.push(paint(geo, from, to, h, rand));
  }
  return mergeGeometries(blades);
}

function branchCoral(seed, from, to) {
  const rand = mulberry32(seed);
  const parts = [];
  const grow = (start, dir, len, radius, depth) => {
    const end = start.clone().addScaledVector(dir, len);
    const branch = new THREE.CylinderGeometry(
      radius * 0.7,
      radius,
      len,
      6,
      1,
      true,
    );
    branch.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
    branch.translate(
      (start.x + end.x) / 2,
      (start.y + end.y) / 2,
      (start.z + end.z) / 2,
    );
    parts.push(branch);
    const joint = new THREE.SphereGeometry(radius * 0.75, 6, 4);
    joint.translate(end.x, end.y, end.z);
    parts.push(joint);
    if (depth <= 0) return;
    const children = 2 + (rand() > 0.65 ? 1 : 0);
    for (let i = 0; i < children; i++) {
      const next = dir.clone();
      next.x += (rand() - 0.5) * 1.4;
      next.z += (rand() - 0.5) * 1.4;
      next.y += 0.25;
      grow(
        end,
        next.normalize(),
        len * (0.7 + rand() * 0.2),
        radius * 0.7,
        depth - 1,
      );
    }
  };
  for (let i = 0; i < 3; i++) {
    const dir = new THREE.Vector3(
      (rand() - 0.5) * 0.9,
      1,
      (rand() - 0.5) * 0.9,
    ).normalize();
    grow(new THREE.Vector3(), dir, 0.24, 0.055, 2);
  }
  return paint(mergeGeometries(parts), from, to, 0.7, rand);
}

function brainCoral(seed, from, to) {
  const rand = mulberry32(seed);
  const geo = new THREE.SphereGeometry(0.34, 40, 28);
  const pos = geo.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const groove = Math.abs(
      Math.sin(p.x * 34 + Math.sin(p.y * 21) * 2.2 + Math.sin(p.z * 27) * 2.2),
    );
    p.multiplyScalar(
      0.92 + groove * 0.09 + Math.sin(p.x * 9) * Math.sin(p.z * 8) * 0.07,
    );
    pos.setXYZ(i, p.x, p.y * 0.7 + 0.12, p.z);
  }
  geo.computeVertexNormals();
  return paint(geo, from, to, 0.4, rand);
}

// Yassı, dalgalı kenarlı plaka (masa) mercan, kısa gövde üstünde
function plateCoral(seed, from, to) {
  const rand = mulberry32(seed);
  const plate = new THREE.SphereGeometry(0.42, 30, 10);
  const pos = plate.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const rad = Math.hypot(x, z);
    const rip =
      Math.sin(ang * 7 + rand() * 0.02) * 0.05 * rad +
      Math.sin(ang * 13) * 0.02 * rad;
    pos.setXYZ(i, x, y * 0.14 + 0.24 + rip, z);
  }
  plate.computeVertexNormals();
  const stem = new THREE.CylinderGeometry(0.06, 0.1, 0.26, 8, 1, true);
  stem.translate(0, 0.13, 0);
  return paint(mergeGeometries([plate, stem]), from, to, 0.34, rand);
}

function tubeSponge(seed, from, to) {
  const rand = mulberry32(seed);
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const h = 0.22 + rand() * 0.5;
    const r = 0.04 + rand() * 0.04;
    const tube = new THREE.CylinderGeometry(r * 1.25, r * 0.75, h, 10, 4, true);
    tube.translate(0, h / 2, 0);
    const lip = new THREE.TorusGeometry(r * 1.25, r * 0.2, 6, 12);
    lip.rotateX(Math.PI / 2);
    lip.translate(0, h, 0);
    const one = mergeGeometries([tube, lip]);
    one.rotateZ((rand() - 0.5) * 0.5);
    one.rotateX((rand() - 0.5) * 0.5);
    one.translate((rand() - 0.5) * 0.26, 0, (rand() - 0.5) * 0.26);
    parts.push(one);
  }
  return paint(mergeGeometries(parts), from, to, 0.7, rand);
}

function lumpSponge(seed, from, to) {
  const rand = mulberry32(seed);
  const parts = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.SphereGeometry(0.12 + rand() * 0.1, 14, 10);
    const pos = g.attributes.position;
    const ph = rand() * 10;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const b = 1 + Math.sin(x * 28 + ph) * Math.sin(z * 24 + y * 9) * 0.16;
      pos.setXYZ(i, x * b, y * b * 0.8, z * b);
    }
    g.computeVertexNormals();
    g.translate(
      (rand() - 0.5) * 0.22,
      0.08 + rand() * 0.06,
      (rand() - 0.5) * 0.22,
    );
    parts.push(g);
  }
  return paint(mergeGeometries(parts), from, to, 0.3, rand);
}

function barnacleClump(seed, from, to) {
  const rand = mulberry32(seed);
  const parts = [];
  for (let i = 0; i < 16; i++) {
    const r = 0.025 + rand() * 0.05;
    const g = new THREE.SphereGeometry(r, 6, 5);
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * 0.2;
    g.scale(1, 0.8 + rand() * 0.8, 1);
    g.translate(Math.cos(a) * d, r * 0.5, Math.sin(a) * d);
    parts.push(g);
  }
  return paint(mergeGeometries(parts), from, to, 0.12, rand);
}

let VARIANTS = null;
function getVariants() {
  if (VARIANTS) return VARIANTS;
  VARIANTS = [
    { kind: "coral", w: 3, geo: branchCoral(41, "#7a2438", "#ff8f86") },
    { kind: "coral", w: 3, geo: branchCoral(53, "#8a4312", "#ffc070") },
    { kind: "coral", w: 2, geo: branchCoral(97, "#3b3f6e", "#b9b4ff") },
    { kind: "coral", w: 2, geo: brainCoral(67, "#5a4a22", "#c4ad62") },
    { kind: "coral", w: 2, geo: brainCoral(71, "#4a2a3a", "#c27a9a") },
    { kind: "coral", w: 2, geo: plateCoral(83, "#2c4a3a", "#8fd1a0") },
    { kind: "sponge", w: 2, geo: tubeSponge(79, "#3d2160", "#b07ad8") },
    { kind: "sponge", w: 2, geo: tubeSponge(89, "#6a4a10", "#e8c34a") },
    { kind: "sponge", w: 2, geo: lumpSponge(101, "#6a2a10", "#e07a3a") },
    {
      kind: "weed",
      w: 5,
      sway: 0.09,
      geo: seaweedTuft(11, "#12351f", "#5f8f3a"),
    },
    {
      kind: "weed",
      w: 3,
      sway: 0.09,
      geo: seaweedTuft(23, "#2a3312", "#9a8f35"),
    },
    {
      kind: "weed",
      w: 3,
      sway: 0.09,
      geo: seaweedTuft(37, "#0f3330", "#3f8f6a"),
    },
    {
      kind: "weed",
      w: 2,
      sway: 0.12,
      geo: seaweedTuft(59, "#3a1520", "#9a3f4a"),
    },
    { kind: "crust", w: 4, geo: barnacleClump(113, "#4a4a40", "#b8b29c") },
    { kind: "crust", w: 3, geo: barnacleClump(127, "#3a4a2a", "#7d8f4a") },
  ];
  return VARIANTS;
}

function Instances({ geometry, matrices, tints, material }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const m = ref.current;
    matrices.forEach((mx, i) => {
      m.setMatrixAt(i, mx);
      m.setColorAt(i, tints[i]);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [matrices, tints]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, matrices.length]}
      frustumCulled={false}
    />
  );
}

const TIME = { value: 0 };

// anchors: [{ position:[x,y,z], radius?, chance?, kinds?, scale?:[min,max],
//             normal?:[x,y,z]  (yüzeyden dışarı doğru eğik büyür),
//             down?: true      (aşağı sarkar: tier altı, halat) }]
export function CoralCluster({
  anchors,
  seed = 1,
  scaleRange = [0.14, 0.32],
  chance = 0.55,
  maxPer = 2,
  kinds = null,
}) {
  const lo = scaleRange[0];
  const hi = scaleRange[1];
  const kk = kinds ? kinds.join() : "";

  const { layout, tints } = useMemo(() => {
    const V = getVariants();
    const rand = mulberry32(seed);
    const layout = V.map(() => []);
    const tints = V.map(() => []);
    const d = new THREE.Object3D();
    const dir = new THREE.Vector3();
    const yaw = new THREE.Quaternion();
    const col = new THREE.Color();
    anchors.forEach((a) => {
      if (rand() > (a.chance ?? chance)) return;
      const allowed = a.kinds ?? kinds;
      const pool = V.map((_, i) => i).filter(
        (i) => !allowed || allowed.includes(V[i].kind),
      );
      if (!pool.length) return;
      const total = pool.reduce((s, i) => s + V[i].w, 0);
      const [smin, smax] = a.scale ?? [lo, hi];
      const n = 1 + (maxPer > 1 && rand() < 0.35 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        let t = rand() * total;
        let vi = pool[0];
        for (const i of pool) {
          t -= V[i].w;
          if (t <= 0) {
            vi = i;
            break;
          }
        }
        const v = V[vi];
        const ang = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * (a.radius ?? 0.15);
        if (a.normal)
          dir
            .set(...a.normal)
            .multiplyScalar(0.9)
            .addScaledVector(UP, 0.5);
        else if (a.down) dir.set(0, -1, 0);
        else dir.set(0, 1, 0);
        dir.x += (rand() - 0.5) * 0.3;
        dir.z += (rand() - 0.5) * 0.3;
        dir.normalize();
        d.quaternion.setFromUnitVectors(UP, dir);
        d.quaternion.multiply(yaw.setFromAxisAngle(UP, rand() * Math.PI * 2));
        const s = smin + rand() * (smax - smin);
        const st =
          v.kind === "weed"
            ? 0.7 + rand() * (rand() > 0.7 ? 1.4 : 0.6)
            : 0.85 + rand() * 0.4;
        d.position.set(
          a.position[0] + Math.cos(ang) * r,
          a.position[1] + (a.yJitter ? (rand() - 0.5) * a.yJitter : 0) - 0.01,
          a.position[2] + Math.sin(ang) * r,
        );
        d.scale.set(s, s * st, s);
        d.updateMatrix();
        layout[vi].push(d.matrix.clone());
        const b = 0.8 + rand() * 0.35;
        const w = (rand() - 0.5) * 0.25;
        tints[vi].push(col.setRGB(b * (1 + w), b, b * (1 - w)).clone());
      }
    });
    return { layout, tints };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchors, seed, lo, hi, chance, maxPer, kk]);

  const [stat, sway] = useMemo(() => {
    const base = {
      vertexColors: true,
      roughness: 0.85,
      side: THREE.DoubleSide,
    };
    const s = new THREE.MeshStandardMaterial(base);
    const w = new THREE.MeshStandardMaterial(base);
    w.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = TIME;
      shader.vertexShader =
        "uniform float uTime;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           float phase = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z;
           float bend = position.y * position.y * 0.1 / length(instanceMatrix[1].xyz);
           transformed.x += sin(uTime * 1.1 + phase + position.y * 2.2) * bend;
           transformed.z += cos(uTime * 0.8 + phase + position.y * 1.6) * bend * 0.6;`,
        );
    };
    w.customProgramCacheKey = () => "reef-sway-v1";
    return [s, w];
  }, []);
  useEffect(
    () => () => {
      stat.dispose();
      sway.dispose();
    },
    [stat, sway],
  );
  useFrame(({ clock }) => {
    TIME.value = clock.elapsedTime;
  });

  const V = getVariants();
  return (
    <group>
      {V.map((v, i) =>
        layout[i].length ? (
          <Instances
            key={`${i}-${layout[i].length}`}
            geometry={v.geo}
            matrices={layout[i]}
            tints={tints[i]}
            material={v.sway ? sway : stat}
          />
        ) : null,
      )}
    </group>
  );
}

// Eski API uyumluluğu için duruyor (artık kullanılmıyor): havada asılı
// benekler yerine yüzeydeki yosun artık shader ile (FouledMaterial) çiziliyor.
export function AlgaeSpeckles() {
  return null;
}
