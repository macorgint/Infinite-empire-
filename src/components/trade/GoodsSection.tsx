"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Pick } from "@/components/realm/parts";
import {
  ADVANCED_GOODS, CATALOGUE, CRAFTED, GOOD_IDS, RECIPES, accessTo, canCraft, homeValue, knownMarkets, marketOwner, priceAt, readLines, storeRoom, techNeeded,
} from "@/core/trade";
import { banOf } from "@/core/covert";
import { RELIC_INSIGHT } from "@/core/research";
import type { AdvancedGood, GoodId } from "@/core/types";
import { formatNumber, formatPrice, formatSigned, formatTenth, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { goodName } from "@/i18n/goodNames";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { GoodTag } from "./GoodGlyph";
import { ownerName } from "./common";

const text = t.living.trade;
const { goods: words } = text;

export function GoodsSection() {
  const { campaign, act } = useCampaign();
  const { openEconomy } = useGameUi();
  const [shown, setShown] = useState<GoodId>("goldwork");
  const held = ADVANCED_GOODS.filter((good) => (campaign.trade.goods[good] ?? 0) > 0);
  const options = [["", words.rest] as const, ...CRAFTED.map((good) => { const tech = techNeeded(good); return [good, `${goodName(good)}${canCraft(campaign, good) || !tech ? "" : ` (${words.needs(t.living.technology.technologies[tech].name)})`}`] as const; })];
  const markets = knownMarkets(campaign).map((site) => ({ site, ...priceAt(campaign, site.id, shown, "sell") })).toSorted((a, b) => b.price - a.price);
  return (
    <div className="stack">
      <section className="tablet-inset">
        <h3>{words.workshops}</h3>
        <p className="note"><Rich text={words.workshopsNote} /></p>
        <ul className="benches">
          {readLines(campaign).map(({ good, state }, slot) => {
            const chosen = campaign.trade.lines[slot] ?? null;
            const recipe = chosen && RECIPES[chosen];
            return (
              <li key={slot} data-state={state}>
                <Pick label={words.bench(slot + 1)} value={chosen ?? ""} options={options} onPick={(id) => act({ kind: "setLine", slot, good: id === "" ? null : (id as AdvancedGood) })} />
                {recipe && <p className="note">{words.makes(formatTenth(recipe.output), goodName(chosen))} {describeAmounts(recipe.input)}.</p>}
                <strong className="bench-state"><Rich text={text.lines[good ? state : "idle"]} plain /></strong>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="tablet-inset">
        <h3>{words.store}</h3>
        <p className="note">{words.storeNote(storeRoom(campaign))} {words.sellNote}</p>
        {held.length === 0 && <p className="note"><Rich text={words.nothing} /></p>}
        <ul className="finds">
          {held.map((good) => {
            const amount = campaign.trade.goods[good]!;
            const half = Math.max(1, Math.floor(amount / 2));
            return (
              <li key={good} className="find">
                <GoodTag id={good} />
                <strong><Rich text={formatTenth(amount)} plain /></strong>
                <small>{t.living.technology.goods[good].text}</small>
                <div className="army-orders">
                  {[...new Set([half, amount])].filter((count) => count <= amount).map((count) => <button key={count} type="button" className="text-button" onClick={() => act({ kind: "sellAtHome", good, quantity: count })}>{words.sell(formatTenth(count), formatNumber(homeValue(campaign, good, count)))}</button>)}
                  {good === "relics" && amount >= 1 && <button type="button" className="text-button" onClick={() => act({ kind: "studyRelic" })}>{words.study(RELIC_INSIGHT)}</button>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="tablet-inset">
        <div className="inset-title"><h3>{words.prices}</h3><button type="button" className="text-button" onClick={() => openEconomy("market")}>{words.toMarket}</button></div>
        <Pick label={words.choose} value={shown} options={GOOD_IDS.map((id) => [id, `${goodName(id)}. ${text.classes[CATALOGUE[id].class]}`] as const)} onPick={(id) => setShown(id as GoodId)} />
        <p className="note">{words.usual(formatPrice(CATALOGUE[shown].value))}. {words.basicNote}</p>
        <ul className="price-list">
          {markets.map(({ site, price, factors }) => {
            const owner = marketOwner(campaign, site.id);
            const ban = banOf(campaign, owner, shown);
            const change = Math.round((price / CATALOGUE[shown].value - 1) * 100);
            const why = factors.toSorted((a, b) => Math.abs(b.points) - Math.abs(a.points)).slice(0, 3).map(({ id, points }) => `${text.factors[id]} ${formatSigned(points)}${t.percent}`).join(", ");
            return (
              <li key={site.id} data-closed={accessTo(campaign, owner) === "closed" || ban !== null}>
                <span><strong><Rich text={site.name} plain /></strong><small>{ownerName(campaign, site.id)}. {ban ? t.living.covert.bans[ban] : text.access[accessTo(campaign, owner)].name}</small></span>
                <span className="price-why"><Rich text={why} plain /></span>
                <b data-trend={change < 0 ? "down" : "up"}>{formatPrice(price)}<small>{formatSigned(change)}{t.percent}</small></b>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
