import { useMemo } from "react";
import * as THREE from "three";
import CausticMaterial from "../effect/caustic/CausticMaterial.jsx";

// Su altında yıllanmış taş/halat görünümü: CausticMaterial üzerine, fragment
// shader'da prosedürel "yosunlanma" katmanı ekler.
//  - dipte (base..base+height aralığının alt kısmı) yoğun yosun + silt (tortu)
//  - yukarı bakan yüzeylerde (üst yüzler) ışık aldığı için daha çok yosun
//  - düzensiz yamalar halinde yeşil / zeytin / kahverengi yosun
//  - ince beyaz-gri midye/barnacle benekleri
// Her mesh kendi uniform'larını taşır; seed ile her parça farklı desen alır.

const NOISE = /* glsl */ `
varying vec3 vFoulP;
varying vec3 vFoulN;
uniform vec4 uFoul;   // x: base, y: height, z: seed, w: strength
uniform vec2 uFoulCfg; // x: freq, y: upBias
float fhash(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float fnoise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(
    mix(mix(fhash(i+vec3(0.,0.,0.)),fhash(i+vec3(1.,0.,0.)),f.x), mix(fhash(i+vec3(0.,1.,0.)),fhash(i+vec3(1.,1.,0.)),f.x), f.y),
    mix(mix(fhash(i+vec3(0.,0.,1.)),fhash(i+vec3(1.,0.,1.)),f.x), mix(fhash(i+vec3(0.,1.,1.)),fhash(i+vec3(1.,1.,1.)),f.x), f.y),
    f.z);
}
`;

const FRAG = /* glsl */ `
{
  float fh = clamp((vFoulP.y - uFoul.x) / max(uFoul.y, 0.0001), 0.0, 1.0);
  vec3 q = vFoulP * uFoulCfg.x + uFoul.z;
  mat3 R = mat3(0.80, 0.60, 0.0, -0.48, 0.64, 0.60, 0.36, -0.48, 0.80);
  float n1 = fnoise(q);
  float n2 = fnoise(R * q * 3.1 + 11.0);
  float n3 = fnoise(R * R * q * 6.0 + 3.0);
  float low = 1.0 - smoothstep(0.0, 0.6, fh);
  float facing = clamp(vFoulN.y * 0.5 + 0.5, 0.0, 1.0);
  float amt = (low * 0.85 + facing * uFoulCfg.y * 0.5 + 0.12) * uFoul.w;
  float cover = smoothstep(0.55 - amt * 0.45, 0.78 - amt * 0.35, n1 + (n2 - 0.5) * 0.25);
  vec3 moss  = mix(vec3(0.10, 0.24, 0.09), vec3(0.34, 0.42, 0.14), n2);
  vec3 algae = mix(moss, vec3(0.30, 0.21, 0.11), smoothstep(0.55, 0.85, n3) * 0.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, algae, cover * 0.88);
  float barn = smoothstep(0.78, 0.95, n3) * low * 0.6 * uFoul.w;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.70, 0.62), barn * (1.0 - cover * 0.5));
  float silt = (1.0 - smoothstep(0.0, 0.15, fh)) * 0.35 * uFoul.w;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.56, 0.38), silt);
}
`;

export function foulHook({
  base = 0,
  height = 3,
  seed = 1,
  strength = 1,
  freq = 6,
  up = 0.6,
} = {}) {
  return (shader) => {
    shader.uniforms.uFoul = {
      value: new THREE.Vector4(base, height, seed, strength),
    };
    shader.uniforms.uFoulCfg = { value: new THREE.Vector2(freq, up) };
    shader.vertexShader = shader.vertexShader
      .replace(
        "void main() {",
        "varying vec3 vFoulP;\nvarying vec3 vFoulN;\nvoid main() {",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vFoulP = position;\n vFoulN = normalize(mat3(modelMatrix) * normal);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", NOISE + "\nvoid main() {")
      .replace("#include <map_fragment>", "#include <map_fragment>\n" + FRAG);
  };
}

// Aynı program cache anahtarını kullanan, fouling'siz CausticMaterial'larla
// karışmasın diye özel anahtar veriyoruz.
const CACHE_KEY = () => "reef-fouled-v1";

export default function FouledMaterial({
  foul = {},
  texture,
  color,
  roughness = 1,
  ...rest
}) {
  const { base, height, seed, strength, freq, up } = foul;
  const hook = useMemo(
    () => foulHook({ base, height, seed, strength, freq, up }),
    [base, height, seed, strength, freq, up],
  );
  return (
    <CausticMaterial
      texture={texture}
      color={color}
      roughness={roughness}
      onBeforeCompile={hook}
      customProgramCacheKey={CACHE_KEY}
      {...rest}
    />
  );
}
