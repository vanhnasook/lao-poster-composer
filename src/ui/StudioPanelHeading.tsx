import { ChevronDown, ChevronUp, X } from 'lucide-react';

export function StudioPanelHeading({ id, title, onClose, onToggleDetent, expanded }: {
  id: string;
  title: string;
  onClose: () => void;
  onToggleDetent?: () => void;
  expanded: boolean;
}) {
  const detentLabel = expanded ? 'ຫຍໍ້ແຜງ' : 'ຂະຫຍາຍແຜງ';
  const DetentIcon = expanded ? ChevronDown : ChevronUp;
  return (
    <header className="studio-panel-heading">
      <h2 id={id} tabIndex={-1}>{title}</h2>
      {onToggleDetent && (
        <button type="button" className="studio-icon studio-detent" aria-label={detentLabel} title={detentLabel} onClick={onToggleDetent}>
          <DetentIcon size={19} aria-hidden="true" />
        </button>
      )}
      <button type="button" className="studio-icon studio-close" aria-label="ປິດແຜງ" title="ປິດແຜງ" onClick={onClose}>
        <X size={20} aria-hidden="true" />
      </button>
    </header>
  );
}

