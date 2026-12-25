import type { ReactNode } from "react";
import type { PortraitDesign, Station } from "./design";

const GOLD = "#d9ae55";
const DEEP = "#8c6727";

/** Buste, cou et vêtement. La coupe suit la silhouette : drapé carré et large, ou corsage ajusté. */
export function Body({ design }: { design: PortraitDesign }) {
  const { gender, stage, garment, glow, robe: [robe, fold], skin: [skin, shade], build: { neck, shoulder, shoulderY, waist } } = design;
  const isMale = gender === "male";
  const isChild = stage === "child";
  const [l, r] = [60 - shoulder, 60 + shoulder];
  const neckline = <path d={`M${60 - neck} 78V${shoulderY - 2}Q60 ${shoulderY + 5} ${60 + neck} ${shoulderY - 2}V78Z`} fill={shade} />;
  if (isMale) {
    return (
      <g>
        {!isChild && <path d={`M${60 - neck} 92L${60 - neck - 9} ${shoulderY}H${60 + neck + 9}L${60 + neck} 92Z`} fill={shade} />}
        {neckline}
        {/* Épaules hautes et droites, torse en bloc. */}
        <path d={`M${l} 142V${shoulderY + 14}Q${l + 1} ${shoulderY + 3} ${l + 13} ${shoulderY}L${60 - neck - 2} ${shoulderY - 5}H${60 + neck + 2}L${r - 13} ${shoulderY}Q${r - 1} ${shoulderY + 3} ${r} ${shoulderY + 14}V142Z`} fill={robe} />
        <path d={`M${60 - waist} 142L${l + 13} ${shoulderY + 14}V142ZM${60 + waist} 142L${r - 13} ${shoulderY + 14}V142Z`} fill={fold} />
        {garment === 0 && <path d={`M${60 - neck - 1} ${shoulderY - 5}L60 ${shoulderY + 28}L${60 + neck + 1} ${shoulderY - 5}Z`} fill={skin} />}
        {garment === 1 && <><path d={`M${60 - neck - 2} ${shoulderY - 5}L${60 + 20} 142H${60 + 36}L${60 + neck + 2} ${shoulderY - 5}Z`} fill={skin} /><path d={`M${60 - neck - 2} ${shoulderY - 5}L${60 + 20} 142`} stroke={GOLD} strokeWidth="3" /></>}
        {garment === 2 && <><path d={`M${60 - neck - 3} ${shoulderY - 9}h${neck * 2 + 6}v10L60 ${shoulderY + 9}l${-neck - 3}-8Z`} fill={fold} /><path d={`M60 ${shoulderY + 9}V142`} stroke={glow} strokeWidth="1.6" /></>}
        {garment === 0 && !isChild && <path d={`M52 ${shoulderY + 6}q8 4 16 0`} stroke={shade} strokeWidth="1.4" fill="none" />}
      </g>
    );
  }
  return (
    <g>
      {neckline}
      {/* Épaules tombantes, bras détachés du corps, taille marquée. */}
      <path d={`M${60 - neck} 100Q${60 - neck - 2} ${shoulderY - 2} ${l + 6} ${shoulderY + 3}Q${l - 1} ${shoulderY + 7} ${l - 1} 142H${l + 10}L${60 - waist - 5} 126H${60 + waist + 5}L${r - 10} 142H${r + 1}Q${r + 1} ${shoulderY + 7} ${r - 6} ${shoulderY + 3}Q${60 + neck + 2} ${shoulderY - 2} ${60 + neck} 100Z`} fill={skin} />
      {/* Robe tissée d'un seul tenant : manches courtes, encolure bateau, plis droits jusqu'à la ceinture. */}
      <path d={`M${60 - neck - 5} ${shoulderY - 1}L${l + 8} ${shoulderY + 3}Q${l} ${shoulderY + 6} ${l - 1} ${shoulderY + 17}L${l + 9} ${shoulderY + 19}Q${60 - waist - 6} ${shoulderY + 24} ${60 - waist} 134L${60 - waist - 2} 142H${60 + waist + 2}L${60 + waist} 134Q${60 + waist + 6} ${shoulderY + 24} ${r - 9} ${shoulderY + 19}L${r + 1} ${shoulderY + 17}Q${r} ${shoulderY + 6} ${r - 8} ${shoulderY + 3}L${60 + neck + 5} ${shoulderY - 1}Q60 ${shoulderY + (garment === 0 ? 13 : 7)} ${60 - neck - 5} ${shoulderY - 1}Z`} fill={robe} />
      <path d={`M${60 - waist + 5} 134L${60 - 10} ${shoulderY + 12}M${60 + waist - 5} 134L${60 + 10} ${shoulderY + 12}M60 134V${shoulderY + 14}`} stroke={fold} strokeWidth="1.5" />
      <path d={`M${l - 1} ${shoulderY + 17}L${l + 9} ${shoulderY + 19}M${r + 1} ${shoulderY + 17}L${r - 9} ${shoulderY + 19}`} stroke={GOLD} strokeWidth="2.2" />
      <path d={`M${60 - waist - 1} 135h${waist * 2 + 2}`} stroke={GOLD} strokeWidth="3" />
      {!isChild && garment === 1 && <path d={`M${l - 1} 142Q${l - 2} ${shoulderY + 6} ${60 - neck - 3} ${shoulderY - 1}L${60 + 8} 142H${60 - 8}L${l + 14} ${shoulderY + 14}V142Z`} fill={fold} opacity=".92" />}
      {!isChild && garment === 2 && <path d={`M${60 - neck - 2} 95Q60 101 ${60 + neck + 2} 95L${60 + neck + 5} ${shoulderY + 1}Q60 ${shoulderY + 10} ${60 - neck - 5} ${shoulderY + 1}Z`} fill={fold} stroke={glow} strokeWidth="1.2" />}
      {!isChild && <path d={`M${l - 1} 134h9M${r + 1} 134h-9`} stroke={GOLD} strokeWidth="3" />}
    </g>
  );
}

/** Large collier de plaques, plus étroit et plongeant sur une robe. */
function Pectoral({ design, rows }: { design: PortraitDesign; rows: readonly string[] }) {
  const { gender, build: { neck, shoulderY } } = design;
  const isMale = gender === "male";
  return rows.map((color, row) => {
    const [half, drop] = isMale ? [neck + 21 - row * 6, 26 - row * 6.5] : [neck + 14 - row * 4, 19 - row * 5];
    return <path key={row} d={`M${60 - half} ${shoulderY - 3 + row}Q60 ${shoulderY + drop * 2 - 6} ${60 + half} ${shoulderY - 3 + row}L${60 + neck} ${shoulderY - 7}Q60 ${shoulderY + 1} ${60 - neck} ${shoulderY - 7}Z`} fill={color} />;
  });
}

const Gem = ({ x = 60, y, glow, size = 5 }: { x?: number; y: number; glow: string; size?: number }) => (
  <><circle cx={x} cy={y} r={size * 1.7} fill={glow} opacity=".28" /><path d={`M${x} ${y - size}l${size * 0.8} ${size}-${size * 0.8} ${size}-${size * 0.8}-${size}Z`} fill={glow} stroke={DEEP} strokeWidth="1" /></>
);

/** Insignes de la charge : on doit reconnaître un général, une prêtresse ou un savant sans lire. */
export function Insignia({ design }: { design: PortraitDesign }) {
  const { station, gender, glow, build: { shoulder, shoulderY, neck, waist } } = design;
  const isMale = gender === "male";
  const y = shoulderY;
  const pauldron = (side: -1 | 1, big: boolean) => {
    const x = 60 + side * (shoulder - (isMale ? 12 : 7));
    return isMale
      ? <g key={side}><path d={`M${x - 15} ${y + 16}L${x - 12} ${y - 6}L${x + side * 3} ${y - (big ? 14 : 9)}L${x + 12} ${y - 6}L${x + 15} ${y + 16}Z`} fill="#33415f" stroke={GOLD} strokeWidth="2" /><path d={`M${x - 9} ${y + 4}h18`} stroke={glow} strokeWidth="2.4" /></g>
      : <g key={side}><path d={`M${x - 10} ${y + 13}Q${x - 9} ${y - 5} ${x} ${y - 6}Q${x + 9} ${y - 5} ${x + 10} ${y + 13}Q${x} ${y + 8} ${x - 10} ${y + 13}Z`} fill="#33415f" stroke={GOLD} strokeWidth="1.8" /><path d={`M${x - 6} ${y + 3}q6-4 12 0`} stroke={glow} strokeWidth="2" fill="none" /></g>;
  };
  const badges: Partial<Record<Station, ReactNode>> = {
    ruler: <><Pectoral design={design} rows={[GOLD, "#1f7f7c", "#a4472f", GOLD]} /><Gem y={y + 13} glow={glow} /></>,
    sovereign: <><Pectoral design={design} rows={["#cfd6e4", "#34456e", "#cfd6e4"]} /><Gem y={y + 12} glow={glow} /></>,
    formerRuler: <Pectoral design={design} rows={[DEEP, "#1f5f5c", DEEP]} />,
    royal: <><path d={`M${60 - neck - 5} ${y - 4}Q60 ${y + 24} ${60 + neck + 5} ${y - 4}`} fill="none" stroke={GOLD} strokeWidth={isMale ? 6 : 4} /><Gem y={y + 11} glow={glow} size={4} /></>,
    commander: <>{pauldron(-1, true)}{pauldron(1, false)}<path d={`M${60 - neck - 6} ${y}L60 ${y + 16}L${60 + neck + 6} ${y}`} fill="none" stroke={GOLD} strokeWidth="3" /><Gem y={y + 17} glow={glow} size={4} /></>,
    priest: <><path d={`M${60 - neck - 4} ${y - 2}Q60 ${y + 20} ${60 + neck + 4} ${y - 2}`} fill="none" stroke="#f4ead2" strokeWidth="7" /><path d={`M${60 + neck + 2} ${y - 1}L${60 + waist - 4} 142h8L${60 + neck + 10} ${y + 1}Z`} fill="#f4ead2" /><circle cx="60" cy={y + 13} r="6" fill={GOLD} /><circle cx="60" cy={y + 13} r="3" fill={glow} /></>,
    vizier: <><path d={`M${60 - neck - 8} ${y - 1}Q60 ${y + 36} ${60 + neck + 8} ${y - 1}`} fill="none" stroke={GOLD} strokeWidth="3.4" strokeDasharray="5 2" /><path d={`M53 ${y + 16}h14v13H53Z`} fill="#2f4f8a" stroke={GOLD} strokeWidth="2" /><path d={`M56 ${y + 20}h8M56 ${y + 24}h8`} stroke={glow} strokeWidth="1.6" /></>,
    treasurer: [0, 1, 2].map((row) => <circle key={row} cx={60 + (row - 1) * 10} cy={y + 9 + (row === 1 ? 5 : 0)} r="5" fill={GOLD} stroke={DEEP} strokeWidth="1.5" />),
    architect: <path d={`M60 ${y + 4}l-9 19M60 ${y + 4}l9 19M54 ${y + 17}h12`} stroke={GOLD} strokeWidth="2.8" fill="none" strokeLinecap="round" />,
    scholar: <><path d={`M${60 - neck - 3} ${y - 3}Q60 ${y + 16} ${60 + neck + 3} ${y - 3}`} fill="none" stroke={glow} strokeWidth="2.6" /><circle cx="60" cy={y + 12} r="6.5" fill="none" stroke={glow} strokeWidth="1.6" /><circle cx="60" cy={y + 12} r="2.4" fill={glow} /></>,
    envoy: <><path d={`M${60 - neck - 4} ${y - 2}L60 ${y + 22}L${60 + neck + 4} ${y - 2}`} fill="none" stroke="#cfd6e4" strokeWidth="4" /><path d={`M54 ${y + 18}q6-6 12 0-6 6-12 0Z`} fill={glow} /></>,
  };
  return <g>{badges[station] ?? <path d={`M${60 - neck - 3} ${y - 3}Q60 ${y + 15} ${60 + neck + 3} ${y - 3}`} fill="none" stroke="#e6d3a8" strokeWidth="2.6" />}</g>;
}

/** Ce que porte la tête : couronne, diadème, visière de campagne ou lentille d'étude. */
export function Headdress({ design }: { design: PortraitDesign }) {
  const { station, gender, glow, stage } = design;
  const isMale = gender === "male";
  if (stage === "child") return station === "royal" ? <path d="M41 47q19-8 38 0" fill="none" stroke={GOLD} strokeWidth="2.8" /> : null;
  switch (station) {
    case "ruler":
      return isMale ? (
        <g><path d="M36 50l3-22L33 10l13 9L60 1l14 18 13-9-6 18 3 22-9-9H45Z" fill={GOLD} stroke={DEEP} /><path d="M41 38h38" stroke="#a4472f" strokeWidth="3" /><path d="M45 28l6 6M75 28l-6 6" stroke={glow} strokeWidth="1.6" /><Gem y={22} glow={glow} size={7} /></g>
      ) : (
        <g><path d="M40 45Q44 26 38 8Q50 12 53 20Q56 6 60 0Q64 6 67 20Q70 12 82 8Q76 26 80 45Q60 33 40 45Z" fill={GOLD} stroke={DEEP} /><path d="M42 40Q60 29 78 40" stroke="#a4472f" strokeWidth="2.6" fill="none" /><Gem y={21} glow={glow} size={6} /><path d="M40 47q-3 10-1 18M80 47q3 10 1 18" stroke={GOLD} strokeWidth="1.8" fill="none" /><circle cx="39" cy="67" r="2.4" fill={glow} /><circle cx="81" cy="67" r="2.4" fill={glow} /></g>
      );
    case "sovereign":
      return isMale
        ? <g><path d="M37 47V33l8-6h30l8 6v14l-6-5H43Z" fill="#cfd6e4" stroke="#5e6b8c" /><path d="M44 35h32" stroke={glow} strokeWidth="2.6" /><Gem y={29} glow={glow} size={5} /></g>
        : <g><path d="M40 46Q60 30 80 46Q74 26 60 18Q46 26 40 46Z" fill="#cfd6e4" stroke="#5e6b8c" /><path d="M46 38Q60 27 74 38" stroke={glow} strokeWidth="2" fill="none" /><Gem y={27} glow={glow} size={4.5} /></g>;
    case "royal":
      return isMale
        ? <g><path d="M39 46h42" stroke={GOLD} strokeWidth="5" /><path d="M54 48l6-10 6 10Z" fill={GOLD} /><circle cx="60" cy="45" r="2.4" fill={glow} /></g>
        : <g><path d="M41 47Q60 34 79 47" fill="none" stroke={GOLD} strokeWidth="2.6" /><path d="M56 41l4-9 4 9-4 5Z" fill={glow} stroke={GOLD} strokeWidth="1.4" /></g>;
    case "commander":
      return isMale
        ? <g><path d="M38 50l2-16 20-9 20 9 2 16-8-7H46Z" fill="#33415f" stroke={GOLD} strokeWidth="2" /><path d="M60 25V8l9 6-9 6" fill="#a4472f" /><path d="M47 38h26" stroke={glow} strokeWidth="2.4" /></g>
        : <g><path d="M41 52Q38 30 60 23Q82 30 79 52Q72 40 60 38Q48 40 41 52Z" fill="#33415f" stroke={GOLD} strokeWidth="1.8" /><path d="M60 23q-2-12 12-15-2 10-8 15" fill="#a4472f" /><path d="M49 37q11-6 22 0" stroke={glow} strokeWidth="2" fill="none" /></g>;
    case "priest":
      return <g><circle cx="60" cy="36" r="6" fill={GOLD} /><circle cx="60" cy="36" r="2.6" fill={glow} />{!isMale && <path d="M41 46Q60 32 79 46L84 78Q80 60 74 48Q60 40 46 48Q40 60 36 78Z" fill="#f4ead2" opacity=".9" />}{isMale && <path d="M40 44q20-10 40 0" fill="none" stroke="#f4ead2" strokeWidth="4" />}</g>;
    case "scholar":
      return <g><circle cx={isMale ? 69.6 : 69} cy="62" r="8" fill={glow} fillOpacity=".18" stroke={glow} strokeWidth="1.6" /><path d="M77 60l6-6" stroke={glow} strokeWidth="1.6" /></g>;
    default:
      return isMale ? null : <g><path d="M42.500 71v7M77.500 71v7" stroke={GOLD} strokeWidth="2.2" strokeLinecap="round" /><circle cx="42.500" cy="80" r="2.2" fill={glow} /><circle cx="77.500" cy="80" r="2.2" fill={glow} /></g>;
  }
}
