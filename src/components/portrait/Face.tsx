import type { Build, PortraitDesign } from "./design";

const X = 60;
/** Contour du visage : une mâchoire en angle pour un homme, un ovale effilé pour une femme. */
function outline({ cheek, jaw, chin, chinY }: Build, isMale: boolean): string {
  const jawY = chinY - (isMale ? 11 : 14);
  return isMale
    ? `M${X - cheek} 50C${X - cheek} 62 ${X - cheek + 0.6} 70 ${X - jaw} ${jawY}L${X - chin} ${chinY - 1.4}Q${X} ${chinY + 2.4} ${X + chin} ${chinY - 1.4}L${X + jaw} ${jawY}C${X + cheek - 0.6} 70 ${X + cheek} 62 ${X + cheek} 50C${X + cheek} 28 ${X - cheek} 28 ${X - cheek} 50Z`
    : `M${X - cheek} 50C${X - cheek - 0.4} 61 ${X - jaw - 3} 70 ${X - jaw} ${jawY}C${X - jaw + 2.4} ${jawY + 7} ${X - chin} ${chinY - 1} ${X} ${chinY}C${X + chin} ${chinY - 1} ${X + jaw - 2.4} ${jawY + 7} ${X + jaw} ${jawY}C${X + jaw + 3} 70 ${X + cheek + 0.4} 61 ${X + cheek} 50C${X + cheek} 27 ${X - cheek} 27 ${X - cheek} 50Z`;
}

const mirrored = (draw: (side: -1 | 1) => React.ReactNode) => ([-1, 1] as const).map((side) => <g key={side}>{draw(side)}</g>);

export function Face({ design }: { design: PortraitDesign }) {
  const { build, gender, stage, skin: [skin, shade], eyes, mood, lashes, wrinkles, scar, hairColor } = design;
  const isMale = gender === "male";
  const isChild = stage === "child";
  const { cheek, jaw, chinY, browWidth, browLift, eyeWidth, eyeHeight, noseWidth, lips } = build;
  const gap = isMale ? 9.6 : 9;
  const eyeY = isChild ? 65 : 62;
  const browY = eyeY - (isMale ? 6.6 : 8.6);
  const tilt = mood === "stern" ? 1.8 : mood === "warm" ? -0.9 : 0;
  const mouthY = chinY - (isMale ? 12.5 : 11.5);
  const mouth = isMale ? 6.6 : 5.6;
  const curve = mood === "warm" ? 2.6 : mood === "stern" ? -1.6 : 0.6;
  const smirk = mood === "sly" ? 1.5 : 0;
  const lipColor = isMale ? "#8a4a38" : "#a13a32";
  return (
    <g>
      {mirrored((side) => <ellipse cx={X + side * (cheek + 0.3)} cy="63" rx="3" ry={isMale ? 5.6 : 4.4} fill={shade} />)}
      <path d={outline(build, isMale)} fill={skin} />
      {/* Modelé : pommette et mâchoire creusées chez l'homme, joue douce chez la femme. */}
      {isMale && !isChild ? (
        <>
          <path d={`M${X + cheek} 48C${X + cheek} 64 ${X + cheek - 1} 72 ${X + jaw} ${chinY - 11}L${X + 7} ${chinY}Q${X + 10} 80 ${X + cheek - 6} 68Z`} fill={shade} opacity=".5" />
          <path d={`M${X - cheek + 1.5} 68l7 6 1.5 9M${X + cheek - 1.5} 68l-7 6-1.5 9`} stroke={shade} strokeWidth="1.5" fill="none" opacity=".8" />
          <path d={`M${X - 2.2} ${chinY - 4.5}q2.2 1.6 4.4 0`} stroke={shade} strokeWidth="1.3" fill="none" />
        </>
      ) : (
        <>
          <path d={`M${X + cheek} 50C${X + cheek} 64 ${X + jaw + 2} 74 ${X + jaw} ${chinY - 14}C${X + 8} ${chinY - 5} ${X + 4} ${chinY - 1} ${X} ${chinY}C${X + 5} 82 ${X + 11} 72 ${X + cheek} 50Z`} fill={shade} opacity=".3" />
          {mirrored((side) => <ellipse cx={X + side * 11} cy="73" rx="4.4" ry="2.6" fill="#c8543c" opacity={isMale ? 0.12 : 0.22} />)}
        </>
      )}
      {mirrored((side) => {
        const at = X + side * gap;
        const [inner, outer] = [at - side * eyeWidth, at + side * eyeWidth];
        return (
          <>
            {isMale
              ? <path d={`M${inner} ${browY + browLift + tilt}L${outer} ${browY - browLift - tilt * 0.6}`} stroke={hairColor === "#17294b" || hairColor === "#101a2c" ? "#1b1713" : hairColor} strokeWidth={browWidth} strokeLinecap="butt" />
              : <path d={`M${inner} ${browY + 1.6 + tilt}Q${at + side} ${browY - browLift} ${outer + side} ${browY + 1}`} stroke="#2a1a12" strokeWidth={browWidth} fill="none" strokeLinecap="round" />}
            {lashes && !isChild && <path d={`M${inner} ${eyeY}Q${at} ${eyeY - eyeHeight * 2.3} ${outer} ${eyeY - 1}L${outer} ${eyeY - 3}Q${at} ${eyeY - eyeHeight * 3} ${inner} ${eyeY}Z`} fill={design.glow} opacity=".55" />}
            <path d={`M${inner} ${eyeY}Q${at} ${eyeY - eyeHeight * 1.9} ${outer} ${eyeY - (lashes ? 1 : 0)}Q${at} ${eyeY + eyeHeight * 1.3} ${inner} ${eyeY}Z`} fill="#fbf3e2" />
            <circle cx={at} cy={eyeY - 0.5} r={isChild ? 2.8 : isMale ? 2.1 : 2.6} fill={eyes} />
            <circle cx={at} cy={eyeY - 0.5} r="1.1" fill="#0c0a0a" /><circle cx={at + 0.8} cy={eyeY - 1.3} r=".6" fill="#fff" />
            <path d={`M${inner} ${eyeY}Q${at} ${eyeY - eyeHeight * 1.9} ${outer} ${eyeY - (lashes ? 1 : 0)}`} stroke="#17100d" strokeWidth={lashes ? 2.1 : 1.5} fill="none" strokeLinecap="round" />
            {lashes && <path d={`M${outer} ${eyeY - 1}l${side * 4.4} -3.2`} stroke="#17100d" strokeWidth="1.7" strokeLinecap="round" />}
            {!isChild && isMale && <path d={`M${outer} ${eyeY}l${side * 3} 1.4`} stroke="#17100d" strokeWidth="1.3" strokeLinecap="round" />}
            {wrinkles > 0 && <path d={`M${inner} ${eyeY + 5}q${side * 4} 2.4 ${side * 8} .6`} stroke={shade} strokeWidth="1.1" fill="none" />}
            {wrinkles > 1 && <path d={`M${X + side * 6} 74q${side * 4} 3 ${side * 3.6} 9`} stroke={shade} strokeWidth="1.2" fill="none" />}
          </>
        );
      })}
      {isMale && !isChild
        ? <path d={`M${X - 1.8} 58L${X - 2.6} 70L${X - noseWidth} 74.500Q${X} 78 ${X + noseWidth} 74.500L${X + 2.6} 70`} stroke={shade} strokeWidth="1.7" fill="none" strokeLinejoin="round" />
        : <path d={`M${X + 0.8} 66q1 4 ${noseWidth - 1} 6.400Q${X} 75 ${X - noseWidth + 1} 73`} stroke={shade} strokeWidth="1.3" fill="none" strokeLinecap="round" />}
      <path d={`M${X - mouth} ${mouthY}Q${X} ${mouthY + curve * 2} ${X + mouth} ${mouthY - smirk}Q${X} ${mouthY + curve * 2 + lips * 1.9} ${X - mouth} ${mouthY}Z`} fill={lipColor} />
      {!isMale && <path d={`M${X - mouth} ${mouthY}Q${X - 2.6} ${mouthY - lips} ${X} ${mouthY - lips * 0.4}Q${X + 2.6} ${mouthY - lips} ${X + mouth} ${mouthY - smirk}Q${X} ${mouthY + curve * 2} ${X - mouth} ${mouthY}Z`} fill={lipColor} opacity=".82" />}
      <path d={`M${X - mouth} ${mouthY}Q${X} ${mouthY + curve * 2} ${X + mouth} ${mouthY - smirk}`} stroke="#4a1d18" strokeWidth="1.1" fill="none" />
      {wrinkles > 1 && <path d={`M${X - 9} 47q9-2.500 18 0M${X - 8} 43.500q8-2 16 0`} stroke={shade} strokeWidth="1" fill="none" />}
      {scar && <path d={isMale ? "M72 52l5 17" : "M71 68l4 8"} stroke="#e9c3a6" strokeWidth="1.6" strokeLinecap="round" />}
    </g>
  );
}

export function Beard({ design }: { design: PortraitDesign }) {
  const { facialHair, hairColor, build: { jaw, cheek, chinY, chin } } = design;
  const top = chinY - 14;
  const frame = `M${X - cheek + 0.5} 66C${X - cheek + 1} 74 ${X - jaw - 1} ${top + 2} ${X - jaw} ${top + 4}L${X - chin - 1} ${chinY + 1}Q${X} ${chinY + 6} ${X + chin + 1} ${chinY + 1}L${X + jaw} ${top + 4}C${X + jaw + 1} ${top + 2} ${X + cheek - 1} 74 ${X + cheek - 0.5} 66L${X + 11} 77Q${X} 73.500 ${X - 11} 77Z`;
  const opening = `M${X - 7} ${chinY - 12.5}Q${X} ${chinY - 15} ${X + 7} ${chinY - 12.5}Q${X} ${chinY - 6} ${X - 7} ${chinY - 12.5}Z`;
  switch (facialHair) {
    case "none":
      return null;
    case "stubble":
      return <path d={frame + opening} fillRule="evenodd" fill={hairColor} opacity=".3" />;
    case "goatee":
      return <path d={`M${X - 8} ${chinY - 14}Q${X} ${chinY - 18} ${X + 8} ${chinY - 14}L${X + 7} ${chinY}Q${X} ${chinY + 8} ${X - 7} ${chinY}Z${opening}`} fillRule="evenodd" fill={hairColor} />;
    case "moustache":
      return <path d={`M${X} ${chinY - 15}Q${X - 8} ${chinY - 18} ${X - 12} ${chinY - 9}Q${X - 5} ${chinY - 12} ${X} ${chinY - 12.6}Q${X + 5} ${chinY - 12} ${X + 12} ${chinY - 9}Q${X + 8} ${chinY - 18} ${X} ${chinY - 15}Z`} fill={hairColor} />;
    case "full":
      return <path d={frame + opening} fillRule="evenodd" fill={hairColor} />;
    case "braided":
      return (
        <g>
          <path d={frame + opening} fillRule="evenodd" fill={hairColor} opacity=".55" />
          <path d={`M${X - 5} ${chinY - 1}h10l-2.500 17h-5Z`} fill={hairColor} />
          <path d={`M${X - 4.500} ${chinY + 3}h9M${X - 4} ${chinY + 8}h8M${X - 3.200} ${chinY + 13}h6.400`} stroke="#e2bb62" strokeWidth="1.8" />
        </g>
      );
  }
}
