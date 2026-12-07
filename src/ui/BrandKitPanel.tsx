import { ImagePlus, Paintbrush, Save } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import type { BrandKit } from '../domain/brand';
import { useResolvedImage } from './useResolvedImage';

export interface BrandKitActions {
  brandKit: BrandKit;
  onUploadLogo: (file: File) => string | void | Promise<string | void>;
  onSaveBrandKit: (kit: BrandKit) => void | Promise<void>;
  onApplyBrandKit: (kit: BrandKit) => void | Promise<void>;
}

const CONTACT_FIELDS = [
  { key: 'shopName', label: 'ຊື່ຮ້ານ', type: 'text' },
  { key: 'phone', label: 'ເບີໂທ', type: 'tel' },
  { key: 'whatsapp', label: 'WhatsApp', type: 'tel' },
  { key: 'facebook', label: 'ຊື່ເພຈ Facebook', type: 'text' },
] as const;

const COLOR_FIELDS = [
  { key: 'primary', label: 'ສີຫຼັກ', fallback: '#134e4a' },
  { key: 'accent', label: 'ສີຮອງ', fallback: '#fbbf24' },
] as const;

const ACTION_ERRORS = {
  upload: 'ອັບໂຫຼດໂລໂກ້ບໍ່ສຳເລັດ',
  save: 'ບັນທຶກ Brand Kit ບໍ່ສຳເລັດ',
  apply: 'ນຳໃຊ້ Brand Kit ບໍ່ສຳເລັດ',
};

function LogoPreview({ source }: { source: string }) {
  const url = useResolvedImage(source);
  const [failedUrl, setFailedUrl] = useState<string>();
  return (
    <div className="studio-logo-preview">
      {url && failedUrl !== url
        ? <img src={url} alt="ໂລໂກ້ຮ້ານ" onError={() => setFailedUrl(url)} />
        : <ImagePlus size={25} aria-hidden="true" />}
    </div>
  );
}

export function BrandKitPanel({ brandKit, onUploadLogo, onSaveBrandKit, onApplyBrandKit }: BrandKitActions) {
  const [changes, setChanges] = useState<Partial<BrandKit>>({});
  const [busy, setBusy] = useState<keyof typeof ACTION_ERRORS | null>(null);
  const [status, setStatus] = useState<{ message: string; error: boolean }>();
  const kit = { ...brandKit, ...changes };

  function edit(key: keyof BrandKit, value: string) {
    setChanges((previous) => ({ ...previous, [key]: value }));
    setStatus(undefined);
  }

  async function perform(action: keyof typeof ACTION_ERRORS, callback: () => Promise<void>, message: string) {
    setBusy(action);
    setStatus(undefined);
    try {
      await callback();
      setStatus({ message, error: false });
    } catch {
      setStatus({ message: ACTION_ERRORS[action], error: true });
    } finally {
      setBusy(null);
    }
  }

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    void perform('upload', async () => {
      const logo = await onUploadLogo(file);
      setChanges((current) => {
        const { logo: previous, ...rest } = current;
        if (typeof logo === 'string') return { ...rest, logo };
        return previous === undefined ? current : rest;
      });
    }, 'ອັບໂຫຼດໂລໂກ້ແລ້ວ');
  }

  return (
    <fieldset className="studio-panel-stack studio-brand-fields" disabled={busy !== null} aria-busy={busy !== null}>
      <div className="studio-logo-row">
        <LogoPreview source={kit.logo} />
        <div className="studio-logo-actions">
          <label className="studio-button studio-upload">
            <ImagePlus size={16} aria-hidden="true" />
            {busy === 'upload' ? 'ກຳລັງອັບໂຫຼດ…' : 'ອັບໂຫຼດໂລໂກ້'}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} />
          </label>
          {kit.logo && <button type="button" className="studio-button" onClick={() => edit('logo', '')}>ລຶບໂລໂກ້</button>}
        </div>
      </div>

      <div className="studio-color-fields">
        {COLOR_FIELDS.map(({ key, label, fallback }) => (
          <label className="studio-field" key={key}>
            <span>{label}</span>
            <span className="studio-color-entry">
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(kit[key]) ? kit[key] : fallback}
                onChange={(event) => edit(key, event.target.value)}
              />
              <span>{kit[key]}</span>
            </span>
          </label>
        ))}
      </div>

      {CONTACT_FIELDS.map(({ key, label, type }) => (
        <label className="studio-field" key={key}>
          <span>{label}</span>
          <input type={type} value={kit[key]} onChange={(event) => edit(key, event.target.value)} />
        </label>
      ))}

      <button type="button" className="studio-button studio-button-primary" onClick={() =>
        void perform('apply', async () => { await onApplyBrandKit(kit); }, 'ນຳໃຊ້ Brand Kit ແລ້ວ')}>
        <Paintbrush size={17} aria-hidden="true" />
        {busy === 'apply' ? 'ກຳລັງນຳໃຊ້…' : 'ນຳໃຊ້ກັບໂປສເຕີ'}
      </button>
      <button type="button" className="studio-button" onClick={() =>
        void perform('save', async () => {
          await onSaveBrandKit(kit);
          setChanges({});
        }, 'ບັນທຶກ Brand Kit ແລ້ວ')}>
        <Save size={17} aria-hidden="true" />
        {busy === 'save' ? 'ກຳລັງບັນທຶກ…' : 'ບັນທຶກ Brand Kit'}
      </button>
      {status && <p className={status.error ? 'studio-feedback is-error' : 'studio-feedback'} role={status.error ? 'alert' : 'status'}>{status.message}</p>}
    </fieldset>
  );
}

