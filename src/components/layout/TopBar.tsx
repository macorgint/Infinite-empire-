import packageJson from "../../../package.json";

export function TopBar() {
  return (
    <header className="topbar">
      <h1>Infinite Empire</h1>
      <span className="version">v{packageJson.version}</span>
    </header>
  );
}
