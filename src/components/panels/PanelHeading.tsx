import { Rich } from "@/components/text/Rich";
import type { ReactNode } from "react";

interface PanelHeadingProps {
  title: string;
  subtitle: ReactNode;
  children?: ReactNode;
}

export function PanelHeading({ title, subtitle, children }: PanelHeadingProps) {
  return (
    <header className="panel-heading">
      <h2><Rich text={title} plain /></h2>
      <p>{subtitle}</p>
      {children}
    </header>
  );
}
