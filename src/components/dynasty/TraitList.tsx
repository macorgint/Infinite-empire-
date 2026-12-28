import { Rich } from "@/components/text/Rich";
import { traitBonus, traitDefinition } from "@/core/dynasty";
import type { TraitId } from "@/core/types";
import { formatSigned, t } from "@/i18n";
import { describeBonus } from "@/i18n/describeDynasty";

/** Ce que le trait change, écrit à partir des règles. */
function effectsOf(id: TraitId): readonly string[] {
  const { experience, prestige } = traitDefinition(id);
  const { growth } = t.dynasty;
  return [
    ...describeBonus(traitBonus([id])),
    ...(experience ? [growth.experience(formatSigned(experience))] : []),
    ...(prestige ? [growth.prestige(formatSigned(prestige))] : []),
  ];
}

/** Traits d'une personne. `reigning` ajoute leurs effets sur l'empire. */
export function TraitList({ traits, reigning = false }: { traits: readonly TraitId[]; reigning?: boolean }) {
  return (
    <ul className="trait-cards">
      {traits.map((id) => {
        const { name, text, tradeOff } = t.dynasty.traits[id];
        return (
          <li key={id}>
            <strong><Rich text={name} plain /></strong>
            <span><Rich text={text} plain /></span>
            <span className="trade-off">
              {t.dynasty.ruler.tradeOff}{t.colon}{tradeOff}
            </span>
            {reigning && <small><Rich text={effectsOf(id).join(", ")} plain /></small>}
          </li>
        );
      })}
    </ul>
  );
}
