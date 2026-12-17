import { Text } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useTranslation } from "react-i18next";
import { useMemo, useState, useEffect } from "react";
import * as THREE from "three";

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2,
    y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.ShapeGeometry(s, 16);
}

// Sahnenin parçası: kameranın son durağında, diğer yazılar gibi dünyada duran
// logo + cümle + buton. Kamera -x yönüne baktığı için +x'e (kameraya) dönük.
function EndCallout({ label, sentence }) {
  const [hover, setHover] = useState(false);
  const g = useMemo(
    () => ({
      logoOuter: roundedRect(0.62, 0.4, 0.09),
      logoInner: roundedRect(0.6, 0.38, 0.08),
      btnOuter: roundedRect(1.18, 0.3, 0.15),
      btnInner: roundedRect(1.14, 0.26, 0.13),
    }),
    [],
  );
  useEffect(() => () => Object.values(g).forEach((x) => x.dispose()), [g]);
  useEffect(
    () => () => {
      document.body.style.cursor = "";
    },
    [],
  );
  const over = (e) => {
    e.stopPropagation();
    setHover(true);
    document.body.style.cursor = "pointer";
  };
  const out = () => {
    setHover(false);
    document.body.style.cursor = "";
  };
  const click = () => {
    window.location.hash = "dive-in";
  };

  return (
    <group position={[-73.4, -9.45, -5.8]} rotation={[0, 1.57, 0]} scale={0.82}>
      {/* R≈ logosu */}
      <group position={[0, 0.46, 0]}>
        <mesh geometry={g.logoOuter}>
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={0.8}
            toneMapped={false}
          />
        </mesh>
        <mesh geometry={g.logoInner} position={[0, 0, 0.002]}>
          <meshBasicMaterial
            color="#1b7f93"
            transparent
            opacity={0.85}
            toneMapped={false}
          />
        </mesh>
        <Text
          position={[0, -0.005, 0.006]}
          fontSize={0.22}
          anchorX="center"
          anchorY="middle"
        >
          R≈
          <meshBasicMaterial color="white" toneMapped={false} />
        </Text>
      </group>

      {/* açıklama cümlesi */}
      <Text
        position={[0, 0.02, 0]}
        fontSize={0.105}
        maxWidth={1.9}
        lineHeight={1.3}
        anchorX="center"
        anchorY="middle"
        textAlign="center"
        outlineWidth={0.004}
        outlineColor="#06586c"
      >
        {sentence}
        <meshStandardMaterial color="white" />
      </Text>

      {/* buton */}
      <group
        position={[0, -0.42, 0]}
        scale={hover ? 1.07 : 1}
        onPointerOver={over}
        onPointerOut={out}
        onClick={click}
      >
        <mesh geometry={g.btnOuter}>
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={0.9}
            toneMapped={false}
          />
        </mesh>
        <mesh geometry={g.btnInner} position={[0, 0, 0.002]}>
          <meshBasicMaterial
            color={hover ? "#4cc0ff" : "#1f8fe0"}
            toneMapped={false}
          />
        </mesh>
        <Text
          position={[0, -0.003, 0.006]}
          fontSize={0.11}
          anchorX="center"
          anchorY="middle"
        >
          {label} →
          <meshBasicMaterial color="white" toneMapped={false} />
        </Text>
      </group>
    </group>
  );
}

// Ported from the real site's TextRague.jsx: title/subtitle + two short
// sentences at their real positions, then the closing CTA as an HTML
// overlay (readable CSS text) right at the final camera position.
export default function TextRague() {
  const { viewport } = useThree();
  const isMobile = viewport.width < 6;
  const positionTitle = isMobile ? [-45.8, -6.9, -7.2] : [-45.6, -6.9, -7.2];
  const positionSubTitle = isMobile ? [-45.8, -6.7, -7.2] : [-45.6, -6.5, -7.2];
  const positionFirstSentence = isMobile
    ? [-56.8, -7.5, -4.1]
    : [-56.8, -7.5, -4.1];
  const positionSecondSentence = isMobile
    ? [-62.8, -8.1, -4.9]
    : [-62.8, -8.1, -4.9];
  const positionEndLogo = isMobile ? [-73, -9.0, -5.4] : [-73, -9.0, -5.25];
  const { t } = useTranslation();

  return (
    <>
      <group>
        <Text
          fontSize={viewport.width * 0.06}
          position={positionTitle}
          rotation={[0, 2.1, 0]}
          anchorX="center"
          anchorY="middle"
        >
          SLABLINE
          <meshStandardMaterial transparent opacity={0.5} color="white" />
        </Text>
        <Text
          fontSize={isMobile ? viewport.width * 0.015 : viewport.width * 0.005}
          position={positionSubTitle}
          rotation={[0, 2.1, 0]}
          anchorX="center"
          anchorY="middle"
        >
          {t("ragueSubtitle")}
          <meshStandardMaterial color="white" />
        </Text>
        <Text
          fontSize={0.07}
          position={positionFirstSentence}
          rotation={[0, 1.7, 0]}
          anchorX="center"
          anchorY="middle"
          textAlign="center"
        >
          {t("ragueFirstSentence")}
          <meshStandardMaterial color="white" />
        </Text>
        <Text
          fontSize={0.07}
          position={positionSecondSentence}
          rotation={[0, 1.5, 0]}
          anchorX="center"
          anchorY="middle"
          textAlign="center"
        >
          {t("ragueSecondSentence")}
          <meshStandardMaterial color="white" />
        </Text>
      </group>
      <EndCallout label={t("btnCta")} sentence={t("endSentence")} />
    </>
  );
}
