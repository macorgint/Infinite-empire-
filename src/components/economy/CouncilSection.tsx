"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import { weekOf } from "@/core/calendar";
import { DECREES, TAXES, checkDecree, planWeek, setTax } from "@/core/economy";
import type { DecreeId, TaxPolicy } from "@/core/types";
import { formatAmount, formatSigned, t } from "@/i18n";
import { amountEntries } from "@/i18n/capitalTexts";
import { describeDecreeRefusal, describeModifier } from "@/i18n/describeEconomy";
import { useCampaign } from "@/state/CampaignProvider";

const { council: text } = t.economy;

/** Décisions du trône : l'impôt, toujours réglable, et les décrets, payés en influence. */
export function CouncilSection() {
  return (
    <>
      <section>
        <h3>{text.taxes}</h3>
        <ul className="choices" role="radiogroup" aria-label={text.taxes}>
          {(Object.keys(TAXES) as TaxPolicy[]).map((id) => (
            <li key={id} role="presentation">
              <Tax id={id} />
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3>{text.decrees}</h3>
        <p className="note"><Rich text={text.decreesNote} /></p>
        <ul className="choices">
          {DECREES.map(({ id }) => (
            <li key={id}>
              <Decree id={id} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Tax({ id }: { id: TaxPolicy }) {
  const { campaign, plan, chooseTax } = useCampaign();
  const { name, text: description } = t.economy.taxes[id];
  const isCurrent = campaign.economy.tax === id;
  const change = planWeek(setTax(campaign, id)).flows.gold.net - plan.flows.gold.net;
  const mood = TAXES[id].satisfaction - TAXES[campaign.economy.tax].satisfaction;
  return (
    <button type="button" className="choice" role="radio" aria-checked={isCurrent} onClick={() => chooseTax(id)}>
      <strong>
        {name}
        {isCurrent && <Icon name="check" size={18} />}
      </strong>
      <span><Rich text={description} plain /></span>
      <span className="choice-effect">{isCurrent ? text.same : text.income(formatSigned(change))}</span>
      {!isCurrent && <span className="choice-effect">{text.satisfaction(formatSigned(mood))}</span>}
    </button>
  );
}

function Decree({ id }: { id: DecreeId }) {
  const { campaign, decree } = useCampaign();
  const { cost, weeks } = DECREES.find((definition) => definition.id === id)!;
  const name = t.economy.modifiers[id];
  const active = campaign.economy.modifiers.find((modifier) => modifier.id === id);
  const refusal = checkDecree(campaign, id);
  return (
    <article className="choice" data-active={active !== undefined}>
      <strong><Rich text={name} plain /></strong>
      <span>{t.economy.decrees[id]}</span>
      <span className="choice-effect"><Rich text={describeModifier(id)} plain /></span>
      <span><Rich text={text.lasts(weeks)} plain /></span>
      <ul className="cost" aria-label={t.capital.cost}>
        {amountEntries(cost).map(([resource, amount]) => (
          <li key={resource} data-resource={resource} data-short={campaign.stocks[resource] < amount}>
            <Icon name={resource} size={17} />
            <span className="visually-hidden">{t.resources[resource].name}</span>
            {formatAmount(resource, amount)}
          </li>
        ))}
      </ul>
      {active?.until ? (
        <p className="choice-active">
          <Icon name="check" size={18} />
          {text.current}, {t.economy.overview.until(active.until - weekOf(campaign.day))}
        </p>
      ) : (
        <div className="order">
          <button type="button" className="action" aria-label={text.issueNamed(name)} aria-disabled={refusal !== null} onClick={() => decree(id)}>
            {text.issue}
          </button>
          {refusal && <p className="order-refusal"><Rich text={describeDecreeRefusal(refusal)} /></p>}
        </div>
      )}
    </article>
  );
}
