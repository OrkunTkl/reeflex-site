import ReefTierStack from "../components/ReefTierStack.jsx";

// Kamera yolu (CameraPath) bu iki yapının tam ortasından, tabandan ~1.4-2.2
// birim yukarıda geçer. Bu yüzden yapılar kamera çizgisine (z ≈ -4.5 / -4.7)
// ortalanmıştır ve dönüş verilmemiştir: alt kattaki sütunlar kamera
// çizgisinin yanında kalır, kamera en üstteki sütunların arasından geçer.
export default function Rague() {
  return (
    <>
      <group position={[-54.2, -9.4, -4.5]}>
        <ReefTierStack scale={0.6} />
      </group>
      <group position={[-65.0, -10.0, -4.7]}>
        <ReefTierStack scale={0.58} />
      </group>
    </>
  );
}
