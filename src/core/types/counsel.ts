export type AdvisorId = "economic" | "military" | "diplomatic" | "scientific" | "royal";
/** Du plus pressant au plus léger. `decision` attend une réponse ; `development` est une idée, sans délai. */
export type CounselSeverity = "urgent" | "warning" | "decision" | "opportunity" | "development";
/** Ce que le joueur veut entendre : l'essentiel, le courant ou tout. */
export type CounselPace = "essential" | "regular" | "everything";

/** Conseil déjà donné. Les noms sont ceux du jour où il a été dit. */
export interface CounselRecord {
  key: string;
  /** Change quand la situation change vraiment : un conseil écarté ne revient qu'à cette condition. */
  signature: string;
  advisor: AdvisorId;
  severity: CounselSeverity;
  /** Contenu du conseil, tel que l'interface sait le raconter. */
  source: unknown;
  /** Première semaine, puis dernière semaine où il valait encore. */
  since: number;
  last: number;
  state: "open" | "resolved" | "dismissed";
}

export interface CounselState {
  muted: readonly AdvisorId[];
  pace: CounselPace;
  /** Du plus ancien au plus récent. */
  records: readonly CounselRecord[];
}
