"use client";

import { Rich } from "@/components/text/Rich";
import { Order, Price } from "@/components/realm/parts";
import { DepositIcon } from "@/components/ui/DepositIcon";
import { checkMine, knowsDeposit, mineCost, mineYield, mineralYield, rarityOf } from "@/core/exploration";
import { landOf } from "@/core/realm";
import type { DepositKind } from "@/core/types";
import { formatAmount, formatTenth, t } from "@/i18n";
import { describeLivingRefusal } from "@/i18n/describeLiving";
import { landName } from "@/i18n/describeRealm";
import { useCampaign } from "@/state/CampaignProvider";
import { useWorld } from "@/state/WorldProvider";

const text = t.living.exploration;

/** Gisements connus sur les terres du joueur : ceux qui produisent, et ceux qui attendent. */
export function MinesSection() {
  const { campaign, act } = useCampaign();
  const { index } = useWorld();
  const { atlas, realm, exploration } = campaign;
  const own = Object.values(atlas.sites).filter(({ id, kind, provinceId }) => kind === "deposit" && landOf(realm, provinceId).ownerId === realm.playerId && knowsDeposit(campaign, id));
  const isOpen = (id: string) => exploration.mines.some(({ depositId }) => depositId === id);
  return (
    <div className="stack">
      <p className="lead"><Rich text={text.minesIntro} /></p>
      {own.length === 0 && <p className="note"><Rich text={text.noDeposits} /></p>}
      <ul className="dealings">
        {own.toSorted((a, b) => Number(isOpen(b.id)) - Number(isOpen(a.id)) || b.richness - a.richness).map(({ id, type, provinceId, richness }) => {
          const kind = type as DepositKind;
          const deposit = index.depositsOf(provinceId).find((other) => other.id === id)!;
          const [resource, amount] = mineYield(kind, richness);
          const refusal = checkMine(campaign, id);
          return (
            <li key={id}>
              <article className="dealing">
                <div className="deposit-card">
                  <DepositIcon kind={kind} rarity={rarityOf(deposit)} richness={richness} state={isOpen(id) ? "active" : "discovered"} size={52} />
                  <p><strong>{t.atlas.deposits[kind].name}</strong><span><Rich text={landName(realm, provinceId)} plain /></span><span>{text.mineYield(`${formatAmount(resource, amount)} ${t.resources[resource].name.toLowerCase()}`)}{mineralYield(kind, richness) > 0 && ` ${text.minerals(formatTenth(mineralYield(kind, richness)))}`}</span></p>
                </div>
                {isOpen(id) ? <p className="effect"><Rich text={text.mineOpen} /></p> : <><Price cost={mineCost(campaign)} /><Order label={text.openMine} refusal={refusal && describeLivingRefusal(refusal)} onOrder={() => act({ kind: "openMine", id })} /></>}
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
