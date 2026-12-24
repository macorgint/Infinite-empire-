"use client";

import { RulerDetails } from "@/components/panels/RulerDetails";
import { ViewSheet } from "@/components/ui/ViewSheet";
import type { DynastyMember } from "@/core/types";
import { RULER } from "@/data/mock/dynasty";
import { t } from "@/i18n";
import { useWorld } from "@/state/WorldProvider";

export function DynastyView() {
  const { dynasty } = useWorld().realm;
  const heirs = dynasty
    .filter((member) => member.successionRank !== undefined)
    .sort((a, b) => (a.successionRank ?? 0) - (b.successionRank ?? 0));
  return (
    <ViewSheet view="dynasty">
      <RulerDetails ruler={RULER} />
      <div className="family">
        {t.dynasty.generations.map((label, generation) => (
          <section key={label}>
            <h3>{label}</h3>
            <ul>
              {dynasty.filter((member) => member.generation === generation).map((member) => (
                <Member key={member.id} member={member} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <section>
        <h3>{t.dynasty.succession}</h3>
        <ol className="succession">
          {heirs.map(({ id, name, role }) => (
            <li key={id}>
              <strong>{name}</strong>
              <span>{role}</span>
            </li>
          ))}
        </ol>
      </section>
    </ViewSheet>
  );
}

function Member({ member }: { member: DynastyMember }) {
  return (
    <li className="member" data-ruler={member.isRuler} data-deceased={member.deathYear !== undefined}>
      <strong>{member.name}</strong>
      <span>{member.role}</span>
      <span>
        {member.deathYear === undefined
          ? t.dynasty.born(member.birthYear)
          : t.dynasty.lived(member.birthYear, member.deathYear)}
      </span>
      <small>{member.note}</small>
    </li>
  );
}
