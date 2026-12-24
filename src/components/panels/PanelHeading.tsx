import type { ReactNode } from "react";

interface PanelHeadingProps {
  title: string;
  subtitle: ReactNode;
  children?: ReactNode;
}

export function PanelHeading({ title, subtitle, children }: PanelHeadingProps) {
  return (
    <header className="panel-heading">
      <h2>{title}</h2>
      <p>{subtitle}</p>
      {children}
    </header>
  );
}
