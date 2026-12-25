import type { Boons, Research } from "@/core/types";
export const techBoons = (research: Research): Boons => (research.done.length > 0 ? {} : {});
