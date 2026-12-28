import { Rich } from "@/components/text/Rich";
import type { Refusal } from "@/core/capital";
import { describeRefusal } from "@/i18n/capitalTexts";

interface OrderButtonProps {
  label: string;
  /** Nom complet pour les lecteurs d'écran, quand plusieurs boutons ont le même texte. */
  fullLabel?: string;
  refusal: Refusal | null;
  onOrder: () => void;
}

/**
 * Bouton d'un ordre. Refusé, il reste actionnable : l'appui rappelle la raison
 * dans un message, et elle est écrite en dessous.
 */
export function OrderButton({ label, fullLabel, refusal, onOrder }: OrderButtonProps) {
  return (
    <div className="order">
      <button type="button" className="action" aria-label={fullLabel} aria-disabled={refusal !== null} onClick={onOrder}>
        {label}
      </button>
      {refusal && <p className="order-refusal"><Rich text={describeRefusal(refusal)} /></p>}
    </div>
  );
}
