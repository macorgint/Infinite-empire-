"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { KingdomLink } from "@/components/realm/parts";
import { ResourceTag } from "@/components/ui/Tags";
import { GOODS, TRADE_GOODS, listTradeProspects, quote, reachOf, type Trade } from "@/core/economy";
import type { TradeGood } from "@/core/types";
import { formatAmount, formatNumber, formatPrice, formatSigned, t } from "@/i18n";
import { describeWeek } from "@/i18n/describeEconomy";
import { useCampaign } from "@/state/CampaignProvider";
import { weekOf } from "@/core/calendar";
import { HistoryChart } from "./HistoryChart";

const { market: text } = t.economy;
const PROSPECTS = 5;

/** Marché royal : une fiche par ressource, puis les royaumes avec qui commercer. */
export function MarketSection() {
  const { campaign } = useCampaign();
  return (
    <>
      <p className="note"><Rich text={text.intro} /></p>
      <ul className="market">
        {TRADE_GOODS.map((good) => (
          <li key={good}>
            <Stall good={good} />
          </li>
        ))}
      </ul>
      <section>
        <h3>{text.routes}</h3>
        <p className="note"><Rich text={text.routesNote} /></p>
        <ul className="ledger">
          {listTradeProspects(campaign, PROSPECTS).map(({ kingdomId, distance, weekly, isOpen }) => (
            <li key={kingdomId}>
              <div>
                <strong><KingdomLink id={kingdomId} /></strong>
                <span><Rich text={t.realm.diplomacy.distance(distance)} plain /></span>
              </div>
              <span className="route-income" data-open={isOpen}>{isOpen ? t.realm.diplomacy.weekly(formatSigned(weekly)) : text.couldBring(formatNumber(weekly))}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

const STEP: Readonly<Record<TradeGood, number>> = { food: 20, water: 10, stone: 10, crystals: 1 };

function Stall({ good }: { good: TradeGood }) {
  const { campaign, plan, exchange } = useCampaign();
  const quoted = quote(campaign, plan, good);
  const { price, buy, sell, factors, canBuy, canSell, limit } = quoted;
  const [wanted, setWanted] = useState(() => STEP[good] * (good === "crystals" ? 1 : 4));
  const quantity = Math.min(wanted, limit);
  const name = t.resources[good].name.toLowerCase();
  const history = campaign.economy.market.history[good];
  const first = weekOf(campaign.day) - history.length;

  const order = (side: Trade["side"]) => {
    const { most, blocked } = reachOf(campaign, quoted, side);
    const amount = Math.min(quantity, most);
    const total = side === "buy" ? Math.ceil(buy * amount) : Math.floor(sell * amount);
    const label = amount === 0 ? text[side === "buy" ? "buyNone" : "sellNone"] : text[side](formatAmount(good, amount), formatNumber(total));
    return { side, amount, blocked, label };
  };

  return (
    <article className="stall" data-resource={good}>
      <header>
        <ResourceTag id={good} />
        <p>
          {text.held} <strong>{formatAmount(good, campaign.stocks[good])}</strong>
        </p>
      </header>
      <dl className="prices">
        <div>
          <dt>{text.price}</dt>
          <dd><Rich text={formatPrice(price)} /></dd>
        </div>
        <div>
          <dt>{text.buyPrice}</dt>
          <dd><Rich text={formatPrice(buy)} /></dd>
        </div>
        <div>
          <dt>{text.sellPrice}</dt>
          <dd><Rich text={formatPrice(sell)} /></dd>
        </div>
      </dl>
      {history.length > 1 ? (
        <HistoryChart
          title={text.history(name)} kind="line" compact height={52} format={formatPrice}
          series={[{ id: good, label: text.price, color: "#155f5e" }]}
          points={history.map((value, index) => ({ label: describeWeek(first + index + 1), values: [value] }))}
        />
      ) : (
        <p className="note"><Rich text={text.noHistory} /></p>
      )}
      <details className="disclosure">
        <summary>
          {text.why}{t.colon}{text.usual(formatPrice(GOODS[good].price))}
        </summary>
        {factors.length === 0 ? (
          <p className="note"><Rich text={text.noFactors} /></p>
        ) : (
          <dl className="lines">
            {factors.map(({ id, points }) => (
              <div key={id}>
                <dt>{t.economy.priceFactors[id]}</dt>
                <dd>{formatSigned(points)}{t.percent}</dd>
              </div>
            ))}
          </dl>
        )}
      </details>
      <div className="quantity">
        <button type="button" className="round-button" aria-label="−" disabled={quantity <= STEP[good]} onClick={() => setWanted(quantity - STEP[good])}>
          <Icon name="minus" size={18} />
        </button>
        <input
          type="range" min={STEP[good]} max={limit} step={STEP[good]} value={quantity} aria-label={text.quantity(name)}
          aria-valuetext={formatAmount(good, quantity)} onChange={(event) => setWanted(Number(event.target.value))}
        />
        <button type="button" className="round-button" aria-label="+" disabled={quantity >= limit} onClick={() => setWanted(quantity + STEP[good])}>
          <Icon name="plus" size={18} />
        </button>
        <output>{formatAmount(good, quantity)}</output>
      </div>
      <div className="stall-orders">
        {[order("buy"), order("sell")].map(({ side, amount, blocked, label }) => (
          <div key={side} className="order">
            <button
              type="button" className="action" aria-disabled={amount === 0} aria-label={`${label}${t.colon}${name}`}
              onClick={() => exchange({ side, good, quantity: amount || quantity })}
            >
              {label}
            </button>
            {blocked && <p className="order-refusal"><Rich text={t.economy.tradeRefusals[blocked]} /></p>}
          </div>
        ))}
      </div>
      <p className="note">
        {text.left}{t.colon}{text.leftBuySell(formatAmount(good, canBuy), formatAmount(good, canSell))}
      </p>
    </article>
  );
}
