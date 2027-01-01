"use client";

import { Rich } from "@/components/text/Rich";
import { Meter } from "@/components/ui/Meter";
import { Order, Price } from "@/components/realm/parts";
import { ANSWER_COST, MATTER_CHOICES, OFFERS, PLOT_ANSWERS, PUNISH_LEGITIMACY, haggleOdds, matterNames, talksChance } from "@/core/families";
import { missingFor } from "@/core/economy";
import type { FamilyMatter, MarriageProposal, Plot } from "@/core/types";
import { t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeDowry, describeOutcome, matchHouse } from "@/i18n/describeFamily";
import { weeksText } from "@/i18n/describeRealm";
import { useCampaign } from "@/state/CampaignProvider";
import { PersonButton } from "./PersonButton";
import { useDynasty } from "./useDynasty";

const text = t.living.family;

/** Tout ce que la famille et les maisons attendent du trône. Rien n'y arrête le temps. */
export function FamilyAffairs() {
  const { families } = useDynasty().campaign;
  const plots = families.plots.filter(({ known }) => known);
  const count = families.matters.length + families.proposals.length + plots.length;
  return (
    <section>
      <h3>{text.houses.waiting}</h3>
      {count === 0 && <p className="note"><Rich text={text.houses.quiet} /></p>}
      <div className="affairs">
        {families.proposals.map((proposal) => <ProposalCard key={proposal.id} proposal={proposal} />)}
        {plots.map((plot) => <PlotCard key={plot.id} plot={plot} />)}
        {families.matters.map((matter) => <MatterCard key={matter.id} matter={matter} />)}
      </div>
    </section>
  );
}

function MatterCard({ matter }: { matter: FamilyMatter }) {
  const { campaign, dynasty, week } = useDynasty();
  const { act } = useCampaign();
  const { id, kind, cast, houses, until } = matter;
  const told = text.matters[kind];
  const names = matterNames(campaign, matter);
  return (
    <article className="affair">
      <h4><Rich text={told.title(names)} plain /></h4>
      <div className="affair-people">{Object.values(cast).flatMap((person) => dynasty.characters[person] ?? []).map((person) => <PersonButton key={person.id} person={person} />)}</div>
      <p><Rich text={told.text(names)} /></p>
      <div className="choices" role="group" aria-label={told.title(names)}>
        {MATTER_CHOICES[kind].map((choice) => {
          const { name, text: story } = told.choices[choice.id]!;
          const missing = choice.cost ? missingFor(campaign.stocks, choice.cost) : null;
          const outcome = describeOutcome(campaign, choice, cast, houses);
          return (
            <button key={choice.id} type="button" aria-disabled={missing !== null} onClick={() => act({ kind: "answerMatter", id, choice: choice.id })}>
              <strong><Rich text={name} plain /></strong>
              <span>
                {story}
                {choice.cost && <small data-short={missing !== null}>{text.matter.cost} {describeAmounts(choice.cost)}</small>}
                {outcome.length > 0 && <small><Rich text={outcome.join(". ")} plain /></small>}
              </span>
            </button>
          );
        })}
      </div>
      <p className="note"><Rich text={text.houses.deadline(weeksText(until - week))} /></p>
    </article>
  );
}

function PlotCard({ plot }: { plot: Plot }) {
  const { campaign, dynasty, reign } = useDynasty();
  const { act } = useCampaign();
  const { id, kind, houseId, instigatorId, targetId, progress } = plot;
  const told = text.plots[kind];
  const target = targetId ? dynasty.characters[targetId]?.name ?? "" : "";
  const instigator = dynasty.characters[instigatorId];
  return (
    <article className="affair" data-tone="covert">
      <h4>{told.name}{t.colon}{text.house(campaign.families.houses[houseId]!.name)}</h4>
      {instigator && <div className="affair-people"><PersonButton person={instigator} /></div>}
      <p><Rich text={told.text.replace("{target}", target)} /></p>
      <Meter label={text.houses.progress} value={Math.round(progress)} max={100} display={`${Math.round(progress)}${t.percent}`} tone="carnelian" />
      <p><strong>{text.houses.ends}{t.colon}</strong>{told.end}</p>
      <div className="affair-answers">
        {PLOT_ANSWERS.map((answer) => {
          const missing = missingFor(campaign.stocks, ANSWER_COST[answer]);
          const order = () => act({ kind: "answerPlot", id, answer });
          const { name, text: story } = text.plotAnswers[answer];
          return (
            <div key={answer}>
              <Price cost={ANSWER_COST[answer]} />
              <Order label={name} tone={answer === "punish" ? "danger" : undefined} refusal={answer === "punish" && reign.legitimacy < PUNISH_LEGITIMACY ? text.refusals.weakThrone : missing && t.refusals.missing(describeAmounts(missing))} onOrder={order} />
              <p className="note">{story}{answer === "negotiate" && ` ${text.houses.talks(talksChance(campaign, plot))}`}</p>
            </div>
          );
        })}
      </div>
    </article>
  );
}

function ProposalCard({ proposal }: { proposal: MarriageProposal }) {
  const { campaign, dynasty } = useDynasty();
  const { act } = useCampaign();
  const { id, personId, partner, from, payer, offer, kingdomId, answerDay } = proposal;
  const { marriage } = text;
  const person = dynasty.characters[personId];
  if (!person) return null;
  const days = Math.max(0, answerDay - campaign.day);
  if (from === "throne") {
    return (
      <article className="affair">
        <h4><Rich text={marriage.asked(partner.name)} plain /></h4>
        <p className="note">{person.name}{t.colon}{marriage.days(days)}. {marriage.youPay}{t.colon}{describeDowry(offer, kingdomId !== null)}.</p>
      </article>
    );
  }
  const answer = (kind: "accept" | "refuse" | "negotiate") => () => act({ kind: "answerMarriage", id, answer: kind });
  const canHaggle = OFFERS[OFFERS.indexOf(offer) + (payer === "partner" ? 1 : -1)] !== undefined;
  const own = dynasty.characters[partner.id];
  return (
    <article className="affair">
      <h4><Rich text={payer === "partner" ? marriage.incoming(person.name, partner.name, matchHouse(campaign, proposal)) : marriage.counter(partner.name)} plain /></h4>
      <div className="affair-people"><PersonButton person={person} />{own && <PersonButton person={own} />}</div>
      <p><strong>{payer === "partner" ? marriage.theyPay : marriage.youPay}{t.colon}</strong>{describeDowry(offer, kingdomId !== null)}</p>
      <div className="affair-answers">
        <div><Order label={marriage.accept} refusal={null} onOrder={answer("accept")} /></div>
        <div>{canHaggle ? <Order label={marriage.haggle} refusal={null} onOrder={answer("negotiate")} /> : null}<p className="note"><Rich text={canHaggle ? marriage.haggleHelp(haggleOdds(campaign, proposal)) : marriage.best} /></p></div>
        <div><Order label={marriage.refuse} refusal={null} onOrder={answer("refuse")} /></div>
      </div>
      <p className="note"><Rich text={marriage.waits(days)} /></p>
    </article>
  );
}
