import { Sparkles, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { EMPTY_BRAND, type BrandKit } from '../domain/brand';
import type { CanvasPresetId } from '../domain/poster';
import { FACEBOOK_PRESETS } from '../domain/presets';
import type { Scene } from '../domain/scene';
import {
  composePromptScene,
  detectPromptPreset,
  INTENT_LABELS,
  MOOD_LABELS,
  parseLaoPrompt,
  PROMPT_SAMPLES,
  type ParsedPrompt,
  type PromptSample,
} from '../prompt';
import { PRESET_LABELS } from './studioPresets';
import './prompt.css';

export interface PromptComposerDialogProps {
  open: boolean;
  initialPresetId: CanvasPresetId;
  brandKit: BrandKit;
  onClose: () => void;
  onGenerate: (scene: Scene, parsed: ParsedPrompt) => void;
}

function hasSavedBrandKit(kit: BrandKit): boolean {
  return Boolean(
    kit.logo ||
      kit.shopName.trim() ||
      kit.phone.trim() ||
      kit.whatsapp.trim() ||
      kit.facebook.trim() ||
      kit.primary.toLowerCase() !== EMPTY_BRAND.primary.toLowerCase() ||
      kit.accent.toLowerCase() !== EMPTY_BRAND.accent.toLowerCase(),
  );
}

function PromptComposerDialogBody({
  initialPresetId,
  brandKit,
  onClose,
  onGenerate,
}: Omit<PromptComposerDialogProps, 'open'>) {
  const titleId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [presetId, setPresetId] = useState<CanvasPresetId>(initialPresetId);
  const [useBrandKit, setUseBrandKit] = useState(() => hasSavedBrandKit(brandKit));

  const brandAvailable = useMemo(() => hasSavedBrandKit(brandKit), [brandKit]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => textareaRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const parsed = useMemo(() => parseLaoPrompt(text, presetId), [text, presetId]);
  const effectivePresetId = presetId;

  function handleTextChange(nextValue: string) {
    setText(nextValue);
    const detected = detectPromptPreset(nextValue, presetId);
    if (detected.presetSource === 'prompt') {
      setPresetId(detected.presetId);
    }
  }

  function applySample(sample: PromptSample) {
    setText(sample.prompt);
    setPresetId(sample.presetId);
    textareaRef.current?.focus();
  }

  function handleGenerate() {
    if (!text.trim()) return;
    const finalParsed = parseLaoPrompt(text, effectivePresetId);
    const scene = composePromptScene(finalParsed, {
      presetId: effectivePresetId,
      useBrandKit,
      brandKit: useBrandKit ? brandKit : undefined,
    });
    onGenerate(scene, { ...finalParsed, presetId: effectivePresetId });
  }

  return (
    <div
      className="prompt-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="prompt-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="prompt-header">
          <div className="prompt-header-copy">
            <h2 id={titleId}>
              <Sparkles size={19} aria-hidden="true" />
              ພິມສ້າງໂປສເຕີ (Offline)
            </h2>
            <p>ພິມຂໍ້ຄວາມພາສາລາວແລ້ວສ້າງ Layer ອັດຕະໂນມັດ 100% ໃນເຄື່ອງ ບໍ່ຕ້ອງໃຊ້ API Key</p>
          </div>
          <button type="button" className="studio-icon" aria-label="ປິດ" title="ປິດ" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="prompt-body">
          <div>
            <span className="prompt-section-label">ລອງກົດຕົວຢ່າງ Prompt</span>
            <div className="prompt-samples" role="group" aria-label="ຕົວຢ່າງ Prompt">
              {PROMPT_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  className="prompt-sample-chip"
                  onClick={() => applySample(sample)}
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="prompt-section-label" htmlFor={titleId + '-input'}>
              ພິມລາຍລະອຽດໂປສເຕີ (ຊື່ສິນຄ້າ, ລາຄາ, ໂປຣໂມຊັນ, ເບີໂທ)
            </label>
            <textarea
              id={titleId + '-input'}
              ref={textareaRef}
              className="prompt-textarea"
              aria-label="ພິມລາຍລະອຽດໂປສເຕີພາສາລາວ"
              placeholder="ຕົວຢ່າງ: ຊານົມໄຂ່ມຸກ 25,000 ₭ ຊື້ 2 ແຖມ 1 ສົ່ງຟຣີ ໂທ 020 5555 8899"
              value={text}
              rows={4}
              onChange={(event) => handleTextChange(event.currentTarget.value)}
              onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && text.trim()) {
                  event.preventDefault();
                  handleGenerate();
                }
              }}
            />
          </div>

          <div>
            <span className="prompt-section-label">ຂະໜາດໂພສ Facebook</span>
            <div className="prompt-presets" role="group" aria-label="ເລືອກຂະໜາດໂພສ Facebook">
              {FACEBOOK_PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="prompt-preset-btn"
                  aria-pressed={effectivePresetId === item.id}
                  onClick={() => setPresetId(item.id)}
                >
                  <span>{PRESET_LABELS[item.id].ratio}</span>
                  <small>{item.ratioLabel}</small>
                </button>
              ))}
            </div>
          </div>

          {parsed.unsupportedSizeNote && (
            <p className="prompt-warning" role="status">
              {parsed.unsupportedSizeNote}
            </p>
          )}

          <label className="prompt-brand-toggle">
            <input
              type="checkbox"
              checked={useBrandKit}
              onChange={(event) => setUseBrandKit(event.currentTarget.checked)}
            />
            <span>
              ໃຊ້ Brand Kit ຂອງຮ້ານ
              <small>
                {brandAvailable
                  ? 'ດຶງສີ, ໂລໂກ້, ຊື່ຮ້ານ ແລະ ເບີຕິດຕໍ່ຈາກ Brand Kit ເຂົ້າໂປສເຕີ'
                  : 'ຍັງບໍ່ໄດ້ຕັ້ງຄ່າ Brand Kit ເພີ່ມເຕີມ (ຕັ້ງຄ່າໄດ້ໃນແຖບ Brand Kit)'}
              </small>
            </span>
          </label>

          {text.trim().length > 0 && (
            <section className="prompt-preview" aria-label="ສະຫຼຸບໂຄງສ້າງໂປສເຕີ">
              <div className="prompt-preview-tags">
                <span className="prompt-preview-tag">{INTENT_LABELS[parsed.intent]}</span>
                <span className="prompt-preview-tag">{PRESET_LABELS[effectivePresetId].ratio}</span>
                <span className="prompt-preview-tag">{MOOD_LABELS[parsed.colorMood]}</span>
              </div>
              <ul className="prompt-preview-list">
                <li>
                  <strong>ຫົວຂໍ້:</strong> {parsed.headline}
                </li>
                {parsed.price && (
                  <li>
                    <strong>{parsed.intent === 'hiring' ? 'ເງິນເດືອນ:' : 'ລາຄາ:'}</strong>{' '}
                    {parsed.oldPrice && <span className="prompt-preview-old">{parsed.oldPrice}</span>}
                    {parsed.price}
                  </li>
                )}
                {parsed.badges.length > 0 && (
                  <li>
                    <strong>ປ້າຍ:</strong> {parsed.badges.join(' · ')}
                  </li>
                )}
                {parsed.contact && (
                  <li>
                    <strong>ຕິດຕໍ່:</strong> {parsed.contact}
                  </li>
                )}
              </ul>
            </section>
          )}
        </div>

        <footer className="prompt-footer">
          <button type="button" className="studio-button" onClick={onClose}>
            ຍົກເລີກ
          </button>
          <button
            type="button"
            className="studio-button studio-button-primary"
            disabled={!text.trim()}
            onClick={handleGenerate}
          >
            <Sparkles size={17} aria-hidden="true" />
            ສ້າງໂປສເຕີ
          </button>
        </footer>
      </div>
    </div>
  );
}

export function PromptComposerDialog({ open, ...props }: PromptComposerDialogProps) {
  if (!open) return null;
  return <PromptComposerDialogBody {...props} />;
}
