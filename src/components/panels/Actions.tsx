import { Icon, type IconName } from "@/components/ui/Icon";
import type { OwnershipStatus } from "@/core/types";
import { t } from "@/i18n";

export interface PanelAction {
  label: string;
  icon: IconName;
  onSelect: () => void;
}

interface ActionsProps {
  actions: readonly PanelAction[];
  status: OwnershipStatus;
}

/** Actions disponibles, puis ordres de jeu encore verrouillés. */
export function Actions({ actions, status }: ActionsProps) {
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
      <h3>{t.info.orders}</h3>
      <ul className="orders">
        {t.orders[status].map((order) => (
          <li key={order}>
            <button type="button" disabled>
              <Icon name="lock" size={16} />
              {order}
            </button>
          </li>
        ))}
      </ul>
      <p className="note">{t.info.ordersNote}</p>
    </section>
  );
}
