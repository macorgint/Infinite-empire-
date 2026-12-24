import { Icon, type IconName } from "@/components/ui/Icon";
import { t } from "@/i18n";

export interface PanelAction {
  label: string;
  icon: IconName;
  onSelect: () => void;
}

/** Actions disponibles depuis un panneau. */
export function Actions({ actions }: { actions: readonly PanelAction[] }) {
  return (
    <section className="panel-section">
      <h3>{t.info.actions}</h3>
      <div className="actions">
        {actions.map(({ label, icon, onSelect }) => (
          <button key={label} type="button" className="action" onClick={onSelect}>
            <Icon name={icon} size={20} />
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
