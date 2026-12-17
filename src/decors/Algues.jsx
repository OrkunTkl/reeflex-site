import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { corridorY, corridorZ, mulberry32 } from "../utils/corridor.js";

// Yosun ve mercanlar tamamen kodla üretilir (ek model dosyası yok) ve
// InstancedMesh ile çizilir.

const UP = new THREE.Vector3(0, 1, 0);

// Yüksekliğe göre koyudan açığa renk + hafif benek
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

// Sivrilen, dalgalı kenarlı, bükülen yapraklardan oluşan bir yosun öbeği
function seaweedTuft(seed, from, to) {
  const rand = mulberry32(seed);
  const blades = [];
  for (let n = 0; n < 11; n++) {
    const h = 0.45 + rand() * 1.0;
    const w = 0.05 + rand() * 0.07;
    const geo = new THREE.PlaneGeometry(1, 1, 4, 18);
    const pos = geo.attributes.position;
    const lean = 0.1 + rand() * 0.45;
    const twist = (rand() - 0.5) * 3;
    const phase = rand() * 6;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i); // -0.5..0.5
      const v = pos.getY(i) + 0.5; // 0..1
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
    geo.translate((rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3);
    blades.push(paint(geo, from, to, h, rand));
  }
  return mergeGeometries(blades);
}

// Dallanan mercan (geyik boynuzu)
function branchCoral(seed, from, to) {
  const rand = mulberry32(seed);
  const parts = [];
  const grow = (start, dir, len, radius, depth) => {
    const end = start.clone().addScaledVector(dir, len);
    const branch = new THREE.CylinderGeometry(
      radius * 0.7,
      radius,
      len,
      7,
      2,
      true,
    );
    branch.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
    branch.translate(
      (start.x + end.x) / 2,
      (start.y + end.y) / 2,
      (start.z + end.z) / 2,
    );
    parts.push(branch);
    const joint = new THREE.SphereGeometry(radius * 0.75, 7, 5);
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
    grow(new THREE.Vector3(), dir, 0.24, 0.055, 3);
  }
  return paint(mergeGeometries(parts), from, to, 0.85, rand);
}

// Beyin mercanı: kıvrımlı oluklu kaya
function brainCoral(seed, from, to) {
  const rand = mulberry32(seed);
  const geo = new THREE.SphereGeometry(0.38, 72, 48);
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
    pos.setXYZ(i, p.x, p.y * 0.7 + 0.16, p.z);
  }
  geo.computeVertexNormals();
  return paint(geo, from, to, 0.45, rand);
}

// Tüp süngerler
function tubeSponge(seed, from, to) {
  const rand = mulberry32(seed);
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const h = 0.25 + rand() * 0.55;
    const r = 0.04 + rand() * 0.04;
    const tube = new THREE.CylinderGeometry(r * 1.25, r * 0.75, h, 12, 6, true);
    tube.translate(0, h / 2, 0);
    const lip = new THREE.TorusGeometry(r * 1.25, r * 0.2, 6, 14);
    lip.rotateX(Math.PI / 2);
    lip.translate(0, h, 0);
    const one = mergeGeometries([tube, lip]);
    one.rotateZ((rand() - 0.5) * 0.5);
    one.rotateX((rand() - 0.5) * 0.5);
    one.translate((rand() - 0.5) * 0.28, 0, (rand() - 0.5) * 0.28);
    parts.push(one);
  }
  return paint(mergeGeometries(parts), from, to, 0.8, rand);
}

function Instances({ geometry, matrices, sway, time }) {
  const ref = useRef();
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.uniforms.uSway = { value: sway };
      shader.vertexShader =
        "uniform float uTime;\nuniform float uSway;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
                float phase = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z;
                float bend = position.y * position.y * uSway / length(instanceMatrix[1].xyz);
                transformed.x += sin(uTime * 1.1 + phase + position.y * 2.2) * bend;
                transformed.z += cos(uTime * 0.8 + phase + position.y * 1.6) * bend * 0.6;`,
        );
    };
    return m;
  }, [sway, time]);

  useLayoutEffect(() => {
    matrices.forEach((m, i) => ref.current.setMatrixAt(i, m));
    ref.current.instanceMatrix.needsUpdate = true;
  }, [matrices]);

  useEffect(
    () => () => {
      material.dispose();
      geometry.dispose();
    },
    [material, geometry],
  );

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, matrices.length]}
      frustumCulled={false}
    />
  );
}

// Koridorun iki yanına, kameranın yolunu kapatmadan yerleştirir
function generateLayout(variantCount) {
  const rand = mulberry32(4242);
  const dummy = new THREE.Object3D();
  const layout = Array.from({ length: variantCount }, () => []);
  const place = (variant, x, z, scale, stretch = 1) => {
    dummy.position.set(x, corridorY(x) - 0.08, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale * stretch, scale);
    dummy.updateMatrix();
    layout[variant].push(dummy.matrix.clone());
  };
  for (let c = 0; c < 46; c++) {
    const x = 3 - c * 1.8 + (rand() - 0.5) * 0.6;
    const side = c % 2 === 0 ? 1 : -1;
    const z = corridorZ(x) + side * (2.2 + rand() * 3.5);
    // 0-2: yosun
    for (let i = 0; i < 3; i++) {
      // çoğu kısa/orta, yaklaşık dörtte biri belirgin şekilde uzun
      const tall = rand() > 0.73;
      const stretch = tall ? 1.8 + rand() * 1.2 : 0.55 + rand() * 0.7;
      place(
        Math.floor(rand() * 3),
        x + (rand() - 0.5) * 1.3,
        z + (rand() - 0.5) * 1.2,
        0.55 + rand() * 0.75,
        stretch,
      );
    }
    // 3+: mercan ve süngerler
    for (let i = 0; i < 3; i++) {
      const variant = 3 + Math.floor(rand() * (variantCount - 3));
      place(
        variant,
        x + (rand() - 0.5) * 1.8,
        z + (rand() - 0.5) * 1.6,
        0.35 + rand() * rand() * 1.5,
        0.75 + rand() * 0.7,
      );
    }
  }
  return layout;
}

export default function Algues() {
  const time = useRef({ value: 0 }).current;
  useFrame((_, dt) => {
    time.value += Math.min(dt, 0.05);
  });

  const geometries = useMemo(
    () => [
      seaweedTuft(11, "#12351f", "#5f8f3a"),
      seaweedTuft(23, "#2a3312", "#9a8f35"),
      seaweedTuft(37, "#0f3330", "#3f8f6a"),
      branchCoral(41, "#7a2438", "#ff8f86"),
      branchCoral(53, "#8a4312", "#ffc070"),
      brainCoral(67, "#5a4a22", "#c4ad62"),
      tubeSponge(79, "#3d2160", "#b07ad8"),
    ],
    [],
  );
  const layout = useMemo(() => generateLayout(geometries.length), [geometries]);

  return geometries.map((geo, i) => (
    <Instances
      key={i}
      geometry={geo}
      matrices={layout[i]}
      sway={i < 3 ? 0.09 : 0}
      time={time}
    />
  ));
}
