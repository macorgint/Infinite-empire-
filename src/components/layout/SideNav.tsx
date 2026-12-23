/** Emplacements réservés : aucun de ces panneaux n'a encore de contenu. */
const SECTIONS = ["Dynastie", "Territoires", "Économie", "Diplomatie"] as const;

export function SideNav() {
  return (
    <nav className="sidenav" aria-label="Panneaux du jeu (à venir)">
      <ul>
        {SECTIONS.map((label) => (
          <li key={label}>
            <button type="button" disabled title="À venir">
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
