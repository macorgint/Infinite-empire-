import { isBasic } from "@/core/trade/goods";
import type { GoodId } from "@/core/types";
import { t } from ".";

/** Nom d'une marchandise, qu'elle vienne des réserves ou de l'entrepôt. */
export const goodName = (id: GoodId): string => (isBasic(id) ? t.resources[id].name : t.living.technology.goods[id].name);
