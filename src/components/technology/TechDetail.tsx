"use client";

import { Rich } from "@/components/text/Rich";
import { Order } from "@/components/realm/parts";
import { Meter } from "@/components/ui/Meter";
import { TECHNOLOGIES, checkTech, costOfTech, daysToLearn, knows, leastDays, pathTo, statusOfTech, technology } from "@/core/research";
import { hasReached } from "@/core/exploration";
import type { TechId } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { describeBoons } from "@/i18n/capitalTexts";
import { describeLivingRefusal } from "@/i18n/describeLiving";
import { describeUnlock } from "@/i18n/describeResearch";
import { useGameUi } from "@/state/GameUiProvider";
import { statecraftTexts } from "@/i18n/statecraftTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { TechGlyph } from "./TechGlyph";

const text = t.living.technology;

/** Fiche d'une technique : ce qu'elle demande, ce qu'elle donne, ce qu'elle ouvre et d'où elle vient. */
export function TechDetail({ id, onSelect }: { id: TechId; onSelect: (id: TechId) => void }) {
  const { campaign, act } = useCampaign();
  const { navigate } = useGameUi();
  const { research, exploration } = campaign;
  const tech = technology(id);
  const { name, text: about, story } = text.technologies[id];
  const status = statusOfTech(campaign, id);
  const refusal = checkTech(campaign, id);
  const cost = costOfTech(id);
  const points = research.progress[id] ?? 0;
  const next = TECHNOLOGIES.filter(({ requires }) => requires.includes(id));
  const isQueued = research.queue.includes(id);
  const steps = pathTo(campaign, id).length;
  const mystery = tech.mystery && exploration.mysteries.find((other) => other.id === tech.mystery);
  const link = (other: TechId) => <button type="button" className="text-button" onClick={() => onSelect(other)}><Rich text={text.technologies[other].name} plain /></button>;
  return (
    <article className="tech-detail" data-branch={tech.branch} data-status={status}>
      <header>
        <TechGlyph tech={tech} size={76} />
        <div>
          <h3><Rich text={name} plain /></h3>
          <p>{text.branches[tech.branch].name}. {text.ages[tech.tier]}. <strong>{text.statuses[status]}</strong></p>
        </div>
      </header>
      <p><Rich text={about} /></p>
      <div className="tech-columns">
        <section>
          <h4>{text.effects}</h4>
          <ul className="effects">{describeBoons(tech.boons).map((effect) => <li key={effect}><Rich text={effect} /></li>)}</ul>
        </section>
        {tech.unlocks.length > 0 && (
          <section>
            <h4>{text.unlocks}</h4>
            <ul className="effects">{tech.unlocks.map(describeUnlock).map((unlock) => <li key={unlock}><Rich text={unlock} /></li>)}</ul>
          </section>
        )}
        {(tech.requires.length > 0 || tech.mystery) && (
          <section>
            <h4>{text.requires}</h4>
            <ul className="requirements">
              {tech.requires.map((required) => <li key={required} data-met={knows(research, required)}>{link(required)}</li>)}
              {tech.mystery && (
                <li data-met={Boolean(mystery && hasReached(mystery, "investigated"))}>
                  {mystery && hasReached(mystery, "located") ? text.mystery(t.living.exploration.mysteries[tech.mystery].name) : text.mysteryUnknown}
                </li>
              )}
            </ul>
          </section>
        )}
        {next.length > 0 && (
          <section>
            <h4>{text.leadsTo}</h4>
            <ul className="tech-next">{next.map((other) => <li key={other.id}>{link(other.id)}</li>)}</ul>
          </section>
        )}
      </div>
      <p className="tech-story"><strong>{text.story}.</strong> {story}</p>
      {status !== "done" && (
        <footer>
          <Meter label={text.cost(cost)} value={points} max={cost} display={points > 0 ? text.points(formatNumber(points), formatNumber(cost)) : text.least(leastDays(id))} tone="gold" />
          <p className="note"><Rich text={status === "active" ? text.left(daysToLearn(campaign, id)) : text.takes(daysToLearn(campaign, id))} /></p>
          {status !== "active" && (
            <div className="tech-orders">
              {!refusal && <Order label={points > 0 ? text.resume : text.start} refusal={null} onOrder={() => act({ kind: "research", id })} />}
              {(research.current !== null || refusal) && (
                <Order
                  label={isQueued ? text.unqueue : steps > 1 ? text.queuePath(steps) : text.queue}
                  refusal={refusal?.reason === "mystery" ? (mystery && hasReached(mystery, "located") ? describeLivingRefusal(refusal) : text.refusals.unfound) : refusal?.reason === "age" ? describeLivingRefusal(refusal) : null}
                  help={refusal?.reason === "mystery" ? { label: statecraftTexts.ways.explore, go: () => navigate("exploration") } : refusal?.reason === "age" ? { label: statecraftTexts.ways.ages, go: () => navigate("ages") } : null}
                  onOrder={() => act({ kind: "queueTech", id })}
                />
              )}
            </div>
          )}
        </footer>
      )}
    </article>
  );
}
