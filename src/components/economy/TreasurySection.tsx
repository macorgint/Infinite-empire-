"use client";

import { Rich } from "@/components/text/Rich";
import { DiagnosisList } from "@/components/help/DiagnosisCard";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { diagnoseTreasury } from "@/core/advisor";
import { bookBalance, summarizeTreasury, weeksLeft } from "@/core/economy";
import { formatNumber, formatSigned, t } from "@/i18n";
import { describeWeek } from "@/i18n/describeEconomy";
import { useCampaign } from "@/state/CampaignProvider";
import { HistoryChart, type Series } from "./HistoryChart";

const { treasury: text } = t.economy;

/** Couple validé pour les visions daltoniennes sur le parchemin ; chaque série garde aussi son nom. */
const flows = (): readonly Series[] => [
  { id: "income", label: t.economy.income, color: "#2a6fb0" },
  { id: "expenses", label: t.economy.expenses, color: "#b4532f" },
];
const reserves = (): readonly Series[] => [{ id: "gold", label: text.reserves, color: "#2a6fb0" }];

/** Livre du trésor : ce qui rentre, ce qui sort, ce qui reste et comment on en est arrivé là. */
export function TreasurySection() {
  const { campaign, plan } = useCampaign();
  const { book, history } = campaign.economy;
  const { gold } = plan.flows;
  const { income, expenses, totalIncome, totalExpenses, net } = summarizeTreasury(plan.lines);
  const health =
    gold.unmet > 0 ? { tone: "critical", say: text.health.empty }
    : net < 0 ? { tone: "warning", say: text.health.draining(weeksLeft(gold) ?? 0) }
    : { tone: "good", say: net === 0 ? text.health.even : text.health.healthy };
  const decisions = [
    { id: "sales", amount: book.sales }, { id: "purchases", amount: -book.purchases }, { id: "works", amount: -book.works },
    { id: "decrees", amount: -book.decrees }, { id: "fortune", amount: book.fortune }, { id: "realm", amount: book.realm },
  ] as const;

  return (
    <>
      <section className="treasury-head" data-tone={health.tone}>
        <div>
          <p className="treasury-reserves">
            <Icon name="gold" size={34} />
            <strong>{formatNumber(gold.before)}</strong>
            <span>{text.reserves}</span>
          </p>
          <Meter label={text.reserves} value={gold.before} max={gold.capacity} display={null} tone="gold" />
          <p className="note"><Rich text={text.room(formatNumber(gold.capacity))} /></p>
        </div>
        <p className="treasury-health">
          <Icon name={health.tone === "good" ? "check" : "alert"} size={22} />
          {health.say}
        </p>
      </section>

      <DiagnosisList items={[diagnoseTreasury(campaign, plan)]} openFirst />

      <section>
        <h3>{text.regular}</h3>
        <div className="even-split">
          <Account title={text.totalIncome} total={totalIncome} rows={income.map(({ id, amount }) => ({ label: text[id], amount }))} />
          <Account title={text.totalExpenses} total={-totalExpenses} rows={expenses.map(({ id, amount }) => ({ label: text[id], amount: -amount }))} />
        </div>
        <p className="treasury-net" data-trend={net < 0 ? "down" : "up"}>
          {text.net}{t.colon}<strong>{formatSigned(net)}</strong>
        </p>
      </section>

      <section>
        <h3>{text.thisWeek}</h3>
        <dl className="lines">
          <div>
            <dt>{text.opening}</dt>
            <dd><Rich text={formatNumber(book.opening)} /></dd>
          </div>
          {decisions.map(({ id, amount }) => (
            <div key={id}>
              <dt>{text[id]}</dt>
              <dd data-trend={amount < 0 ? "down" : "up"}>{formatSigned(amount)}</dd>
            </div>
          ))}
          <div className="lines-total">
            <dt>{text.reserves}</dt>
            <dd><Rich text={formatNumber(book.opening + bookBalance(book))} /></dd>
          </div>
        </dl>
      </section>

      {history.length === 0 ? (
        <section>
          <h3>{text.history}</h3>
          <p className="note"><Rich text={text.noHistory} /></p>
        </section>
      ) : (
        <section className="charts">
          <HistoryChart
            title={text.history} kind="bars" series={flows()} format={formatNumber}
            points={history.map(({ week, income: earned, expenses: spent }) => ({ label: describeWeek(week), values: [earned, spent] }))}
          />
          <HistoryChart
            title={text.reservesHistory} kind="line" series={reserves()} format={formatNumber} height={150}
            points={history.map(({ week, gold: reserves }) => ({ label: describeWeek(week), values: [reserves] }))}
          />
          <details className="disclosure">
            <summary>{text.table}</summary>
            <div className="table-scroll">
              <table className="records">
                <thead>
                  <tr>
                    <th scope="col">{t.economy.week.label}</th>
                    <th scope="col" className="number">{t.economy.income}</th>
                    <th scope="col" className="number">{t.economy.expenses}</th>
                    <th scope="col" className="number">{text.reserves}</th>
                  </tr>
                </thead>
                <tbody>
                  {history.toReversed().map(({ week, income: earned, expenses: spent, gold: reserves }) => (
                    <tr key={week}>
                      <th scope="row">{describeWeek(week)}</th>
                      <td className="number">{formatNumber(earned)}</td>
                      <td className="number">{formatNumber(spent)}</td>
                      <td className="number">{formatNumber(reserves)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}
    </>
  );
}

function Account({ title, total, rows }: { title: string; total: number; rows: readonly { label: string; amount: number }[] }) {
  return (
    <dl className="lines">
      {rows.map(({ label, amount }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd><Rich text={formatSigned(amount)} /></dd>
        </div>
      ))}
      <div className="lines-total">
        <dt>{title}</dt>
        <dd><Rich text={formatSigned(total)} /></dd>
      </div>
    </dl>
  );
}
