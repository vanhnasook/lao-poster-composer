import { useEffect, useRef, useState } from 'react';
import { deliverPoster, exportPoster } from '../export';
import { getPreset } from '../domain/presets';
import { useEditor } from './store';

export function useExport(engine: 'html' | 'canvas', notify: (message: string) => void) {
  const node = useRef<HTMLDivElement>(null);
  const [closeEditToken, closeEdit] = useState(0);
  const [format, setFormat] = useState<'png' | 'jpg'>('png');
  const [modal, setModal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useEffect(() => () => { if (modal) URL.revokeObjectURL(modal); }, [modal]);

  async function download() {
    if (!node.current || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const editor = useEditor.getState();
      editor.commitGesture();
      const scene = useEditor.getState().scene;
      const preset = getPreset(scene.presetId);
      const blob = await exportPoster(scene, { format, engine, node: node.current,
        closeEditing() { closeEdit(token => token + 1); editor.select(null); } });
      const delivery = await deliverPoster(blob,
        'lao-poster-' + preset.width * 2 + 'x' + preset.height * 2 + '.' + format, setModal);
      if (delivery === 'download' || delivery === 'share') notify('ສົ່ງອອກຮູບ ' + format.toUpperCase() + ' ສຳເລັດ');
    } catch (error) {
      notify(error instanceof Error && /[\u0e80-\u0eff]/u.test(error.message) ? error.message : 'ສົ່ງອອກຮູບບໍ່ສຳເລັດ · ກະລຸນາລອງໃໝ່');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { node, closeEditToken, format, setFormat, modal, closeModal: () => setModal(null), busy, download };
}
