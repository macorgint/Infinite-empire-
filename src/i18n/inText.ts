/** Nom d'une marchandise au milieu d'une phrase. Le Summ et le Summat gardent leur majuscule. */
export const inText = (name: string) => (name.startsWith("Summ") ? name : name.toLowerCase());
