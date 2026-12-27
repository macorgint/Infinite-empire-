/** Remplit les noms d'un texte de récit. */
export const fillNames = (template: string, values: Readonly<Record<string, string | number>>): string => template.replace(/\{(\w+)\}/g, (hole, key: string) => String(values[key] ?? hole));
