import { describe, expect, it } from "vitest";
import { weekOf } from "@/core/calendar";
import { PEOPLE, memsesId, staffPlan } from "@/core/cities";
import { checkConstruction, checkExpansion, checkUpgrade } from "@/core/capital";
import { decodeCampaign, encodeCampaign, startCampaign } from "@/core/campaign";
import { LIVING_PLAYERS, liveWeek } from "@/core/campaign/livingBots";
import { checkDecree, planWeek, quote } from "@/core/economy";
import { ME, SEAT, borderWith, enrich, fresh, muster, neighbours, rich, without, world, worlds } from "@/core/realm/fixtures";
import { scoreBetween } from "@/core/realm/relations";
import { declareWar } from "@/core/realm/wars";
import { availableTechs } from "@/core/research";
import type { Campaign } from "@/core/types";
import { ADVISORS, PACES, dismissCounsel, isSoundCounsel, keepCounsel, listCounsel, listDebates, muteAdvisor, pastCounsel, recallCounsel, setPace, visibleCounsel, type Counsel } from ".";

const read = (campaign: Campaign) => listCounsel(campaign, planWeek(campaign));
const shown = (campaign: Campaign) => visibleCounsel(campaign, read(campaign));
const keep = (campaign: Campaign) => keepCounsel(campaign, planWeek(campaign));
const later = (campaign: Campaign, weeks: number): Campaign => ({ ...campaign, day: campaign.day + weeks * 10 });
/** Trop de bouches et des greniers vides. */
const starving: Campaign = { ...fresh, stocks: { ...fresh.stocks, food: 0, water: 40 }, capital: { ...fresh.capital, population: fresh.capital.population * 5 } };
const find = (campaign: Campaign, key: string) => read(campaign).find((counsel) => counsel.key.startsWith(key));

const sagas = (["KARU", "DUNE-7", "SHARDS"] as const).map((seed, index) => {
  let campaign = startCampaign(worlds.get(seed)!);
  const moments: Campaign[] = [];
  const news: number[] = [];
  for (let week = 0; week < 150; week++) {
    const before = new Set(shown(campaign).map(({ key, signature }) => `${key}|${signature}`));
    campaign = liveWeek(campaign, LIVING_PLAYERS[[3, 1, 4][index]!]!).campaign;
    news.push(shown(campaign).filter(({ key, signature }) => !before.has(`${key}|${signature}`)).length);
    if (week % 5 === 0) moments.push(campaign);
  }
  return { campaign, moments, news };
});
const moments = sagas.flatMap((saga) => saga.moments);

describe("le Conseil lit la vraie situation", () => {
  it("signale une pénurie de vivres, et se tait quand elle est réglée", () => {
    const hunger = read(starving).filter(({ key }) => /food/i.test(key));
    expect(hunger.length).toBeGreaterThan(0);
    expect(hunger[0]!.advisor).toBe("economic");
    expect(["urgent", "warning"]).toContain(hunger[0]!.severity);
    const fed: Campaign = { ...rich, stocks: { ...rich.stocks, food: 400 } };
    expect(read(fed).filter(({ key, severity }) => /^alert.*food/.test(key) && severity === "urgent")).toEqual([]);
  });

  it("signale un manque de bras là où les postes dépassent les habitants, et nulle part ailleurs", () => {
    const last = moments.at(-1)!;
    const busy: Campaign = { ...last, workforce: { ...last.workforce, capital: Object.fromEntries(PEOPLE.map((id) => [id, Math.round(last.workforce.capital[id] / 12)])) as typeof last.workforce.capital } };
    const isShort = (campaign: Campaign) => PEOPLE.some((id) => staffPlan(campaign, memsesId(campaign)).short[id] >= 10);
    const told = (campaign: Campaign) => read(campaign).some(({ key }) => key === `growth-peopleShort-${memsesId(campaign)}`);
    expect([isShort(busy), told(busy)]).toEqual([true, true]);
    for (const campaign of moments) expect(told(campaign)).toBe(isShort(campaign));
  });

  it("signale une armée ennemie devant la capitale", () => {
    const [foe] = neighbours;
    const wars = (campaign: Campaign) => find(campaign, "realm-siegeHome") ?? find(campaign, "realm-enemyNear");
    expect(wars(fresh)).toBeUndefined();
    const { campaign, mine } = borderWith(enrich({ ...fresh, day: 600 }, foe!), foe!);
    const war = declareWar(campaign, foe!, ME, "conquest", mine);
    if (!war.ok) throw new Error("guerre refusée");
    const [, near] = muster(war.campaign, foe!, SEAT, { infantry: 900 });
    const threat = wars(near);
    expect(threat?.advisor).toBe("military");
    expect(threat?.severity).toBe("urgent");
  });

  it("ne propose un traité qu'à une cour qui existe et avec qui l'on peut parler", () => {
    const treaties = moments.flatMap((campaign) => read(campaign).flatMap(({ source }) => (source.from === "realm" && (source.advice.id === "tradePossible" || source.advice.id === "pactPossible") ? [{ campaign, id: source.advice.kingdomId! }] : [])));
    expect(treaties.length).toBeGreaterThan(0);
    for (const { campaign, id } of treaties) {
      expect(campaign.realm.kingdoms[id]!.fallenWeek).toBeNull();
      expect(scoreBetween(campaign, ME, id)).toBeGreaterThan(-25);
    }
  });

  it("ne conseille jamais une technique indisponible ni une action refusée", () => {
    let checked = 0;
    for (const campaign of moments) {
      const plan = planWeek(campaign);
      for (const { path, key } of listCounsel(campaign, plan)) {
        if (path.to === "tech") { expect(availableTechs(campaign), key).toContain(path.tech); checked++; }
        if (path.to !== "remedy") continue;
        checked++;
        const { remedy } = path;
        if (remedy.kind === "build") expect(checkConstruction(campaign, campaign.capital.provinceId, remedy.type) === null || campaign.capital.buildings.some((building) => building.type === remedy.type && checkUpgrade(campaign, building) === null), `${key} ${remedy.type}`).toBe(true);
        if (remedy.kind === "decree") expect(checkDecree(campaign, remedy.id), key).toBeNull();
        if (remedy.kind === "expand") expect(checkExpansion(campaign), key).toBeNull();
        if (remedy.kind === "market" && remedy.good) { const { canBuy, canSell } = quote(campaign, plan, remedy.good); expect(remedy.side === "sell" ? canSell : canBuy, key).toBeGreaterThan(0); }
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it("ne donne pas deux fois le même conseil, et classe du plus pressant au plus léger", () => {
    const order = ["urgent", "decision", "warning", "opportunity", "development"];
    for (const campaign of moments) {
      const all = read(campaign);
      expect(new Set(all.map(({ key }) => key)).size).toBe(all.length);
      const ranks = all.map(({ severity }) => order.indexOf(severity));
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    }
  });

  it("les cinq conseillers ont tous eu quelque chose à dire", () => {
    expect(new Set(moments.flatMap((campaign) => read(campaign).map(({ advisor }) => advisor)))).toEqual(new Set(ADVISORS));
  });

  it("reste discret : à peine un sujet nouveau par semaine en rythme normal", () => {
    for (const { news } of sagas) expect(news.reduce((sum, count) => sum + count, 0) / news.length).toBeLessThan(2);
  });

  it("le même état donne le même conseil", () => {
    for (const campaign of moments.slice(0, 6)) expect(read(decodeCampaign(encodeCampaign(campaign), worlds.get("KARU")!).campaign)).toEqual(read(campaign));
  });
});

describe("les désaccords", () => {
  it("opposent deux conseillers différents, sur des faits présents", () => {
    const debates = moments.flatMap((campaign) => listDebates(campaign, planWeek(campaign)));
    expect(debates.length).toBeGreaterThan(0);
    for (const { sides: [one, other] } of debates) expect(one.advisor).not.toBe(other.advisor);
    // Le même sujet, des camps qui changent de raison : chaque débat nomme ce qu'il oppose.
    for (const { params } of debates) expect(Object.values(params).every((value) => value !== undefined && value !== "")).toBe(true);
    const armed = enrich(rich, neighbours[0]!);
    const angry = { ...armed, realm: { ...armed.realm, factions: { ...armed.realm.factions, priesthood: { ...armed.realm.factions.priesthood, satisfaction: 20 } } }, research: { ...armed.research, current: availableTechs(armed)[0]! } };
    expect(listDebates(angry, planWeek(angry)).find(({ id }) => id === "learning")?.sides.map(({ advisor }) => advisor)).toEqual(["scientific", "royal"]);
  });
  it("n'existent pas quand tout va bien", () => {
    expect(listDebates(fresh, planWeek(fresh)).filter(({ id }) => id === "peace" || id === "networks")).toEqual([]);
  });
});

describe("la mémoire du Conseil", () => {
  const first = (campaign: Campaign, isWanted: (counsel: Counsel) => boolean) => read(campaign).find(isWanted)!;
  const idea = ({ severity }: Counsel) => severity === "opportunity";

  it("un conseil écarté ne revient pas, sauf si on le rappelle ou si la situation change", () => {
    const kept = keep(starving);
    const target = first(kept, ({ key }) => key.startsWith("alert"));
    const silenced = dismissCounsel(kept, target);
    expect(shown(silenced).map(({ key }) => key)).not.toContain(target.key);
    expect(shown(keep(later(silenced, 8))).map(({ key }) => key)).not.toContain(target.key);
    expect(pastCounsel(silenced).map(({ key }) => key)).toContain(target.key);
    expect(shown(recallCounsel(silenced, target.key)).map(({ key }) => key)).toContain(target.key);
    const worse = visibleCounsel(silenced, [{ ...target, signature: "autre" }]);
    expect(worse).toHaveLength(1);
  });

  it("une alerte dure tant que son motif dure ; une simple idée se retire", () => {
    const kept = keep(starving);
    const alert = first(kept, ({ key }) => key.startsWith("alert"));
    const light = first(kept, idea);
    const long = later(kept, PACES.regular.patience + 2);
    const seen = visibleCounsel(long, [alert, light]).map(({ key }) => key);
    expect(seen).toEqual([alert.key]);
  });

  it("un motif disparu ferme le conseil et le garde dans l'historique", () => {
    const kept = keep(starving);
    const target = first(kept, ({ key }) => key.startsWith("alert"));
    const solved = keep(later({ ...kept, stocks: rich.stocks }, 1));
    if (!read(solved).some(({ key }) => key === target.key)) expect(pastCounsel(solved).find(({ key }) => key === target.key)?.state).toBe("resolved");
    else expect(solved.counsel.records.some(({ key }) => key === target.key)).toBe(true);
    expect(pastCounsel(keep(later({ ...kept, stocks: rich.stocks }, 1))).length).toBeGreaterThan(0);
  });

  it("obéit aux réglages : conseiller muet et rythme", () => {
    const quiet = ADVISORS.reduce((campaign, id) => muteAdvisor(campaign, id, true), starving);
    expect(shown(quiet)).toEqual([]);
    expect(shown(muteAdvisor(starving, "economic", true)).some(({ advisor }) => advisor === "economic")).toBe(false);
    const [least, usual, most] = (["essential", "regular", "everything"] as const).map((pace) => shown(setPace(starving, pace)));
    expect(least!.every(({ severity }) => severity !== "opportunity" && severity !== "development")).toBe(true);
    expect(least!.length).toBeLessThanOrEqual(usual!.length);
    expect(usual!.length).toBeLessThanOrEqual(most!.length);
  });

  it("se garde avec la partie, sans grossir sans fin", () => {
    const { campaign } = sagas[0]!;
    expect(campaign.counsel.records.length).toBeLessThanOrEqual(60);
    expect(isSoundCounsel(campaign.counsel)).toBe(true);
    const again = decodeCampaign(encodeCampaign(campaign), world).campaign;
    expect(again.counsel).toEqual(campaign.counsel);
    expect(campaign.counsel.records.every(({ since, last }) => since <= last && last <= weekOf(campaign.day))).toBe(true);
  });
});

describe("conseils de la version 16", () => {
  it("dit ce qui ralentit une recherche, et se tait quand le frein est levé", () => {
    const [tech] = availableTechs(fresh);
    const slow: Campaign = { ...fresh, research: { ...fresh.research, current: tech!, team: [], funding: "lean" }, dynasty: { ...fresh.dynasty, court: { ...fresh.dynasty.court, scholar: null } } };
    expect(find(slow, "state-slowScience")?.source).toMatchObject({ params: { tech } });
    expect(find({ ...slow, research: { ...slow.research, current: null } }, "state-slowScience")).toBeUndefined();
  });

  it("montre une frontière ouverte face à un voisin hostile, et se tait dès qu'une armée la garde", () => {
    const [foe] = neighbours;
    const { campaign, mine, theirs } = borderWith(enrich({ ...fresh, day: 600 }, foe!), foe!);
    const war = declareWar(campaign, foe!, ME, "conquest", mine);
    if (!war.ok) throw new Error("guerre refusée");
    const [, near] = muster(without(war.campaign, ME), foe!, theirs, { infantry: 2_000 });
    // Une armée au loin : le conseil nomme la province, au lieu de dire que l'empire n'a pas de soldats.
    const { lands } = near.realm;
    const far = Object.values(lands).find(({ id, links }) => id !== mine && !links.some((link) => link.id === mine))!;
    const [, angry] = muster(near, ME, far.id, { infantry: 900 });
    expect(scoreBetween(angry, ME, foe!)).toBeLessThanOrEqual(-25);
    const told = find(angry, `state-weakBorder-${mine}`);
    expect(told).toMatchObject({ advisor: "military", path: { to: "province", id: mine } });
    expect(find(muster(angry, ME, mine, { infantry: 400 })[1], `state-weakBorder-${mine}`)).toBeUndefined();
  });

  it("prévient quand une ville se vide, avec sa cause", () => {
    // Les réserves vides ne chassent personne le premier jour : il faut que la faim dure.
    const { streaks } = starving.economy;
    const leaving: Campaign = { ...starving, economy: { ...starving.economy, satisfaction: 12, streaks: { ...streaks, food: 12, water: 12 } } };
    expect(find(starving, "state-peopleFalling")).toBeUndefined();
    const found = find(leaving, "state-peopleFalling");
    expect(found).toMatchObject({ advisor: "economic", severity: "warning" });
    expect(found!.source).toMatchObject({ params: { cityId: memsesId(starving), amount: expect.any(Number) } });
  });
});
