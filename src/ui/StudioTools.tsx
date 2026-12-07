import type { ReactNode } from 'react';
import {
  ArrowDown, ArrowUp, Copy, ImagePlus, Pencil, QrCode, Sparkles, Tag, Trash2,
} from 'lucide-react';
import type { PosterElement } from '../types/poster';

const SHOP_BADGES = ['ສົ່ງຟຣີ', 'ຂາຍດີ', 'ສິນຄ້າໃໝ່', 'ຮັບໂອນ BCEL One'];

export function AddPanel({ tools, onUseTool, onAddBadge, onAddQr, onOpenPrompt }: {
  tools?: ReactNode;
  onUseTool: () => void;
  onAddBadge: (label: string) => void;
  onAddQr: () => void;
  onOpenPrompt?: () => void;
}) {
  return (
    <div className="studio-panel-stack">
      {onOpenPrompt && (
        <button type="button" className="studio-button studio-button-primary studio-add-prompt" onClick={onOpenPrompt}>
          <Sparkles size={18} aria-hidden="true" />
          ພິມສ້າງໂປສເຕີ (Prompt)
        </button>
      )}
      {tools && (
        <div className="studio-tool-grid" onClick={(event) => {
          const button = (event.target as Element).closest('button');
          if (button && !button.disabled && !event.defaultPrevented) onUseTool();
        }}>
          {tools}
        </div>
      )}
      <section className="studio-panel-stack">
        <h3>ປ້າຍສຳລັບຮ້ານ</h3>
        <div className="studio-chip-list">
          {SHOP_BADGES.map((label) => (
            <button type="button" className="studio-chip" key={label} onClick={() => onAddBadge(label)}>
              <Tag size={15} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </section>
      <button type="button" className="studio-qr-option" onClick={onAddQr}>
        <QrCode size={25} aria-hidden="true" />
        <span>
          <strong>ສະແກນຈ່າຍ BCEL One</strong>
          <small>ເພີ່ມກອບ ແລ້ວປ່ຽນເປັນຮູບ QR ຂອງຮ້ານ</small>
        </span>
      </button>
    </div>
  );
}

export interface SelectionActions {
  onEditText?: (id: string) => void;
  onReplaceImage?: (id: string) => void;
  onMoveLayer?: (id: string, direction: 'up' | 'down') => void;
  onDuplicateElement?: (id: string) => void;
  onDeleteElement?: (id: string) => void;
}

export function QuickPill({ element, onEdit, onMoveLayer, onDuplicateElement, onDeleteElement }: {
  element: PosterElement;
  onEdit: (trigger: HTMLElement) => void;
} & Omit<SelectionActions, 'onEditText' | 'onReplaceImage'>) {
  const editLabel = element.type === 'image' ? 'ປ່ຽນຮູບ' : 'ແກ້ໄຂ';
  const EditIcon = element.type === 'image' ? ImagePlus : Pencil;
  return (
    <div className="studio-quick-pill" role="group" aria-label={element.name} data-editor-only="true">
      <button type="button" onClick={(event) => onEdit(event.currentTarget)} className="studio-quick-edit">
        <EditIcon size={17} aria-hidden="true" />
        {editLabel}
      </button>
      {onMoveLayer && (
        <>
          <button type="button" aria-label="ຍ້າຍຂຶ້ນໜ້າ" title="ຍ້າຍຂຶ້ນໜ້າ" onClick={() => onMoveLayer(element.id, 'up')}>
            <ArrowUp size={17} aria-hidden="true" />
          </button>
          <button type="button" aria-label="ຍ້າຍລົງຫຼັງ" title="ຍ້າຍລົງຫຼັງ" onClick={() => onMoveLayer(element.id, 'down')}>
            <ArrowDown size={17} aria-hidden="true" />
          </button>
        </>
      )}
      {onDuplicateElement && (
        <button type="button" aria-label="ສຳເນົາ" title="ສຳເນົາ" onClick={() => onDuplicateElement(element.id)}>
          <Copy size={17} aria-hidden="true" />
        </button>
      )}
      {onDeleteElement && (
        <button type="button" className="studio-quick-delete" aria-label="ລຶບ" title="ລຶບ" onClick={() => onDeleteElement(element.id)}>
          <Trash2 size={17} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

