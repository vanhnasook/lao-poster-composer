import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  ImagePlus,
  Layers,
  ShieldAlert,
  Sparkles,
  QrCode,
  Trash2,
} from 'lucide-react';
import type {
  CanvasPreset,
  CanvasPresetId,
  ImageElement,
  LaoFontId,
  PosterBackground,
  PosterElement,
  ShapeElement,
  TextElement,
} from '../types/poster';
import {
  BRAND_BACKGROUNDS,
  FACEBOOK_PRESETS,
  getLaoTypographyHealth,
  LAO_FONTS,
  QUICK_LAO_SNIPPETS,
} from '../utils/laoText';
import { hasLao } from '../text/segmenter';
import { PLACEHOLDER_QR_SVG } from '../utils/defaultImages';
import { InspectorRange } from '../ui/InspectorRange';
import { PRESET_LABELS } from '../ui/studioPresets';

export interface InspectorPanelProps {
  selectedElement: PosterElement | null;
  preset: CanvasPreset;
  background: PosterBackground;
  onChangePreset: (presetId: CanvasPresetId) => void;
  onChangeBackground: (bg: PosterBackground) => void;
  onUploadBackground: () => void;
  onUpdateElement: (id: string, patch: Partial<PosterElement>, commitHistory?: boolean) => void;
  onCommitGesture?: () => void;
  onReplaceImage: (id: string) => void;
  onMoveLayer: (id: string, direction: 'up' | 'down') => void;
  onCenterHorizontal: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
}

function colorValue(value?: string, fallback = '#ffffff') {
  if (!value) return fallback;
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  if (/^#[0-9a-f]{3}$/i.test(value)) return '#' + [...value.slice(1)].map((digit) => digit.repeat(2)).join('');
  return fallback;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  selectedElement,
  preset,
  background,
  onChangePreset,
  onChangeBackground,
  onUploadBackground,
  onUpdateElement,
  onCommitGesture,
  onReplaceImage,
  onMoveLayer,
  onCenterHorizontal,
  onDuplicateElement,
  onDeleteElement,
}) => {
  if (!selectedElement) {
    return (
      <aside className="inspector-panel">
        <div className="panel-section">
          <div className="panel-title">
            <Layers size={16} />
            <span>ຂະໜາດໂພສ Facebook</span>
          </div>
          <div className="preset-list">
            {FACEBOOK_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`preset-btn ${preset.id === p.id ? 'active' : ''}`}
                aria-pressed={preset.id === p.id}
                onClick={() => onChangePreset(p.id)}
              >
                <span className="preset-icon" aria-hidden="true" style={{ aspectRatio: p.width + ' / ' + p.height }} />
                <span className="preset-name">
                  {p.name}
                  <small>{PRESET_LABELS[p.id].use}</small>
                </span>
                <span className="preset-size">{p.ratioLabel}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="panel-section">
          <div className="panel-title">
            <Sparkles size={16} />
            <span>ພື້ນຫຼັງ (Background)</span>
          </div>

          <label className="field-label">ສີພື້ນຫຼັງແບບກຳນົດເອງ</label>
          <div className="color-row">
            <input
              type="color"
              aria-label="ສີພື້ນຫຼັງແບບກຳນົດເອງ"
              value={background.type === 'solid' ? colorValue(background.value) : '#ffffff'}
              onChange={(e) => onChangeBackground({ type: 'solid', value: e.target.value })}
              className="color-picker"
            />
            <span className="color-hex">
              {background.type === 'solid' ? background.value : 'Gradient / Image'}
            </span>
          </div>

          <label className="field-label" style={{ marginTop: 12 }}>
            ຊຸດສີແນະນຳສຳລັບຮ້ານຄ້າ
          </label>
          <div className="swatch-grid">
            {BRAND_BACKGROUNDS.map((bg) => (
              <button
                key={bg.name}
                type="button"
                className={`swatch-btn ${background.value === bg.value ? 'active' : ''}`}
                style={{ background: bg.value }}
                title={bg.name}
                aria-label={bg.name}
                aria-pressed={background.value === bg.value}
                onClick={() => onChangeBackground({ type: bg.type, value: bg.value })}
              />
            ))}
          </div>

          <button
            type="button"
            className="secondary-btn full-width"
            style={{ marginTop: 12 }}
            onClick={onUploadBackground}
          >
            <ImagePlus size={16} />
            <span>ອັບໂຫຼດຮູບພື້ນຫຼັງ</span>
          </button>
        </div>

        <div className="panel-tip">
          <strong>💡 ເຄັດລັບ:</strong> ກົດເລືອກຂໍ້ຄວາມ ຫຼື ຮູບພາບເທິງໂປສເຕີເພື່ອແກ້ໄຂ, ຫຼື Double-click ທີ່ຂໍ້ຄວາມເພື່ອພິມແກ້ໄຂໂດຍກົງ.
        </div>
      </aside>
    );
  }

  const renderLayerActions = () => (
    <div className="panel-section">
      <div className="panel-title">ຈັດການ Layer</div>
      <div className="action-grid">
        <button
          type="button"
          className="icon-action-btn"
          onClick={() => onMoveLayer(selectedElement.id, 'up')}
          title="ຍ້າຍຂຶ້ນໜ້າ"
        >
          <ArrowUp size={15} />
          <span>ຂຶ້ນໜ້າ</span>
        </button>
        <button
          type="button"
          className="icon-action-btn"
          onClick={() => onMoveLayer(selectedElement.id, 'down')}
          title="ຍ້າຍລົງຫຼັງ"
        >
          <ArrowDown size={15} />
          <span>ລົງຫຼັງ</span>
        </button>
        <button
          type="button"
          className="icon-action-btn"
          onClick={() => onCenterHorizontal(selectedElement.id)}
          title="ຈັດກາງແນວນອນ"
        >
          <AlignCenter size={15} />
          <span>ຈັດກາງ</span>
        </button>
        <button
          type="button"
          className="icon-action-btn"
          onClick={() => onDuplicateElement(selectedElement.id)}
          title="ສຳເນົາ"
        >
          <Copy size={15} />
          <span>ສຳເນົາ</span>
        </button>
      </div>
      <button
        type="button"
        className="danger-btn full-width"
        style={{ marginTop: 10 }}
        onClick={() => onDeleteElement(selectedElement.id)}
      >
        <Trash2 size={15} />
        <span>ລຶບອົງປະກອບນີ້</span>
      </button>
    </div>
  );

  if (selectedElement.type === 'text') {
    const txt = selectedElement as TextElement;
    const fontMeta = LAO_FONTS.find((f) => f.id === txt.fontFamily) ?? LAO_FONTS[0];
    const laoText = hasLao(txt.text);
    const health = getLaoTypographyHealth(txt.lineHeight, txt.safeLaoBox, txt.fontFamily, laoText ? txt.letterSpacing : 0);

    function updateText(text: string) {
      onUpdateElement(txt.id, hasLao(text) ? { text, letterSpacing: 0 } : { text });
    }

    return (
      <aside className="inspector-panel">
        <div className="panel-section">
          <div className="panel-title">ແກ້ໄຂຂໍ້ຄວາມພາສາລາວ</div>
          <textarea
            className="lao-textarea"
            rows={3}
            value={txt.text}
            aria-label="ແກ້ໄຂຂໍ້ຄວາມພາສາລາວ"
            onChange={(e) => updateText(e.target.value)}
            placeholder="ພິມຂໍ້ຄວາມພາສາລາວ..."
          />

          <div className="snippet-wrap">
            {QUICK_LAO_SNIPPETS.map((chip) => (
              <button
                key={chip}
                type="button"
                className="snippet-chip"
                onClick={() => updateText(txt.text ? txt.text + ' ' + chip : chip)}
              >
                + {chip}
              </button>
            ))}
          </div>
        </div>

        <div className="panel-section">
          <div className="panel-title">ຟອນລາວ & ໄລຍະບັນທັດ (ບໍ່ເພ)</div>

          <div className={`health-banner ${health.ok ? 'ok' : 'warn'}`}>
            {health.ok ? <CheckCircle2 size={16} /> : <ShieldAlert size={16} />}
            <span>{health.message}</span>
            {!health.ok && (
              <button
                type="button"
                className="fix-btn"
                onClick={() =>
                  onUpdateElement(txt.id, {
                    lineHeight: fontMeta.recommendedLineHeight,
                    safeLaoBox: true,
                    autoWrapLao: true,
                    ...(laoText && { letterSpacing: 0 }),
                  })
                }
              >
                ແກ້ອັດຕະໂນມັດ
              </button>
            )}
          </div>

          <label className="field-label">ເລືອກຟອນລາວ</label>
          <select
            className="select-input"
            aria-label="ເລືອກຟອນລາວ"
            value={txt.fontFamily}
            onChange={(e) => {
              const nextFontId = e.target.value as LaoFontId;
              const nextMeta = LAO_FONTS.find((f) => f.id === nextFontId) ?? LAO_FONTS[0];
              const nearestWeight = nextMeta.weights.includes(txt.fontWeight)
                ? txt.fontWeight
                : nextMeta.weights[nextMeta.weights.length - 1];
              onUpdateElement(txt.id, {
                fontFamily: nextFontId,
                fontWeight: nearestWeight,
                lineHeight: Math.max(txt.lineHeight, nextMeta.recommendedLineHeight),
              });
            }}
          >
            {LAO_FONTS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
          <div className="field-hint">{fontMeta.description}</div>

          <div className="two-col" style={{ marginTop: 10 }}>
            <div>
              <InspectorRange
                key={txt.id + '-fontSize'}
                label={'ຂະໜາດ (' + txt.fontSize + 'px)'}
                min={18}
                max={140}
                value={txt.fontSize}
                onUpdate={(fontSize, commit) => onUpdateElement(txt.id, { fontSize }, commit)}
                onCommitGesture={onCommitGesture}
              />
            </div>
            <div>
              <label className="field-label">ຄວາມໜາ</label>
              <select
                className="select-input"
                aria-label="ຄວາມໜາ"
                value={txt.fontWeight}
                onChange={(e) => onUpdateElement(txt.id, { fontWeight: Number(e.target.value) })}
              >
                {fontMeta.weights.map((w) => (
                  <option key={w} value={w}>
                    {w >= 800 ? `${w} (ໜາພິເສດ)` : w === 700 ? '700 (ໜາ)' : w === 400 ? '400 (ປົກກະຕິ)' : w}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ marginTop: 10 }}>
            <InspectorRange
              key={txt.id + '-lineHeight'}
              label={'ໄລຍະຫ່າງບັນທັດ (' + txt.lineHeight.toFixed(2) + ') · ແນະນຳ ' + fontMeta.recommendedLineHeight}
              min={1.28}
              max={2.2}
              value={txt.lineHeight}
              step={0.01}
              recommendation={fontMeta.recommendedLineHeight}
              onUpdate={(lineHeight, commit) => onUpdateElement(txt.id, { lineHeight }, commit)}
              onCommitGesture={onCommitGesture}
            />
          </div>

          {laoText && <p className="field-hint">ໄລຍະຕົວອັກສອນລາວໃຊ້ 0px ເພື່ອໃຫ້ສະຫຼະຢູ່ຖືກບ່ອນ</p>}
          <div className="toggle-list">
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={txt.safeLaoBox}
                onChange={(e) => onUpdateElement(txt.id, { safeLaoBox: e.target.checked })}
              />
              <span>ກອບກັນສະຫຼະຕັດຂອບ (Safe Lao Padding)</span>
            </label>
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={txt.autoWrapLao}
                onChange={(e) => onUpdateElement(txt.id, { autoWrapLao: e.target.checked })}
              />
              <span>ຕັດຄຳລາວອັດຕະໂນມັດບໍ່ໃຫ້ຂາດກາງຄຳ</span>
            </label>
          </div>
        </div>

        <div className="panel-section">
          <div className="panel-title">ສີ & ການຈັດວາງ</div>
          <div className="two-col">
            <div>
              <label className="field-label">ສີຕົວໜັງສື</label>
              <div className="color-row">
                <input
                  type="color"
                  aria-label="ສີຕົວໜັງສື"
                  value={colorValue(txt.color)}
                  onChange={(e) => onUpdateElement(txt.id, { color: e.target.value })}
                  className="color-picker"
                />
                <span className="color-hex">{txt.color}</span>
              </div>
            </div>
            <div>
              <label className="field-label">ສີພື້ນປ້າຍ</label>
              <div className="color-row">
                <input
                  type="color"
                  aria-label="ສີພື້ນປ້າຍ"
                  value={colorValue(txt.backgroundColor, '#fef3c7')}
                  onChange={(e) =>
                    onUpdateElement(txt.id, {
                      backgroundColor: e.target.value,
                      paddingX: txt.paddingX ?? 20,
                      paddingY: txt.paddingY ?? 10,
                      borderRadius: txt.borderRadius ?? 16,
                    })
                  }
                  className="color-picker"
                />
                {txt.backgroundColor && (
                  <button
                    type="button"
                    className="mini-clear-btn"
                    onClick={() => onUpdateElement(txt.id, { backgroundColor: undefined })}
                  >
                    ລ້າງ
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="align-row" style={{ marginTop: 10 }}>
            <button
              type="button"
              className={`align-btn ${txt.textAlign === 'left' ? 'active' : ''}`}
              aria-label="ຈັດຊ້າຍ"
              aria-pressed={txt.textAlign === 'left'}
              onClick={() => onUpdateElement(txt.id, { textAlign: 'left' })}
            >
              <AlignLeft size={16} />
            </button>
            <button
              type="button"
              className={`align-btn ${txt.textAlign === 'center' ? 'active' : ''}`}
              aria-label="ຈັດກາງ"
              aria-pressed={txt.textAlign === 'center'}
              onClick={() => onUpdateElement(txt.id, { textAlign: 'center' })}
            >
              <AlignCenter size={16} />
            </button>
            <button
              type="button"
              className={`align-btn ${txt.textAlign === 'right' ? 'active' : ''}`}
              aria-label="ຈັດຂວາ"
              aria-pressed={txt.textAlign === 'right'}
              onClick={() => onUpdateElement(txt.id, { textAlign: 'right' })}
            >
              <AlignRight size={16} />
            </button>
            <button
              type="button"
              className={`align-btn ${txt.textDecoration === 'line-through' ? 'active' : ''}`}
              onClick={() =>
                onUpdateElement(txt.id, {
                  textDecoration: txt.textDecoration === 'line-through' ? 'none' : 'line-through',
                })
              }
              title="ຂີດຂ້າ (ສຳລັບລາຄາເກົ່າ)"
              aria-label="ຂີດຂ້າ"
              aria-pressed={txt.textDecoration === 'line-through'}
            >
              <span style={{ textDecoration: 'line-through', fontWeight: 700 }}>S</span>
            </button>
          </div>
        </div>

        {renderLayerActions()}
      </aside>
    );
  }

  if (selectedElement.type === 'image') {
    const img = selectedElement as ImageElement;
    const isQr = img.src === PLACEHOLDER_QR_SVG || img.name === 'QR · BCEL One';
    return (
      <aside className="inspector-panel">
        <div className="panel-section">
          <div className="panel-title">{isQr ? 'ຮູບ QR · BCEL One' : 'ຮູບພາບສິນຄ້າ'}</div>
          <button
            type="button"
            className="primary-btn full-width"
            onClick={() => onReplaceImage(img.id)}
          >
            {isQr ? <QrCode size={16} /> : <ImagePlus size={16} />}
            <span>{isQr ? 'ປ່ຽນຮູບ QR ຂອງຮ້ານ' : 'ອັບໂຫຼດຮູບໃໝ່ແທນ'}</span>
          </button>

          <label className="field-label" style={{ marginTop: 12 }}>
            ການຈັດວາງຮູບ
          </label>
          <div className="two-col">
            <button
              type="button"
              className={`secondary-btn ${img.objectFit === 'cover' ? 'active-outline' : ''}`}
              aria-pressed={img.objectFit === 'cover'}
              onClick={() => onUpdateElement(img.id, { objectFit: 'cover' })}
            >
              ເຕັມກອບ (Cover)
            </button>
            <button
              type="button"
              className={`secondary-btn ${img.objectFit === 'contain' ? 'active-outline' : ''}`}
              aria-pressed={img.objectFit === 'contain'}
              onClick={() => onUpdateElement(img.id, { objectFit: 'contain' })}
            >
              ພໍດີກອບ (Contain)
            </button>
          </div>

          <InspectorRange
            key={img.id + '-borderRadius'}
            label={'ຄວາມມົນຂອງມຸມ (' + img.borderRadius + 'px)'}
            min={0}
            max={250}
            value={img.borderRadius}
            onUpdate={(borderRadius, commit) => onUpdateElement(img.id, { borderRadius }, commit)}
            onCommitGesture={onCommitGesture}
          />

          <div className="two-col" style={{ marginTop: 10 }}>
            <div>
              <InspectorRange
                key={img.id + '-borderWidth'}
                label={'ຄວາມໜາຂອບ (' + img.borderWidth + 'px)'}
                min={0}
                max={20}
                value={img.borderWidth}
                onUpdate={(borderWidth, commit) => onUpdateElement(img.id, { borderWidth }, commit)}
                onCommitGesture={onCommitGesture}
              />
            </div>
            <div>
              <label className="field-label">ສີຂອບ</label>
              <input
                type="color"
                aria-label="ສີຂອບ"
                value={colorValue(img.borderColor)}
                onChange={(e) => onUpdateElement(img.id, { borderColor: e.target.value })}
                className="color-picker"
              />
            </div>
          </div>

          <label className="toggle-row" style={{ marginTop: 10 }}>
            <input
              type="checkbox"
              checked={img.shadow}
              onChange={(e) => onUpdateElement(img.id, { shadow: e.target.checked })}
            />
            <span>ເງົາໃຕ້ຮູບ (Drop Shadow)</span>
          </label>
        </div>
        {renderLayerActions()}
      </aside>
    );
  }

  const shape = selectedElement as ShapeElement;
  return (
    <aside className="inspector-panel">
      <div className="panel-section">
        <div className="panel-title">ກອບ & ຮູບຊົງ</div>
        <label className="field-label">ສີພື້ນ</label>
        <div className="color-row">
          <input
            type="color"
            aria-label="ສີພື້ນ"
            value={colorValue(shape.fill)}
            onChange={(e) => onUpdateElement(shape.id, { fill: e.target.value })}
            className="color-picker"
          />
          <span className="color-hex">{shape.fill}</span>
        </div>

        <InspectorRange
          key={shape.id + '-borderRadius'}
          label={'ຄວາມມົນຂອງມຸມ (' + shape.borderRadius + 'px)'}
          min={0}
          max={120}
          value={shape.borderRadius}
          onUpdate={(borderRadius, commit) => onUpdateElement(shape.id, { borderRadius }, commit)}
          onCommitGesture={onCommitGesture}
        />

        <label className="toggle-row" style={{ marginTop: 10 }}>
          <input
            type="checkbox"
            checked={Boolean(shape.shadow)}
            onChange={(e) => onUpdateElement(shape.id, { shadow: e.target.checked })}
          />
          <span>ເງົາ (Drop Shadow)</span>
        </label>
      </div>
      {renderLayerActions()}
    </aside>
  );
};
