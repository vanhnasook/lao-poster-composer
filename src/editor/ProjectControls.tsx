import { useEffect, useRef } from 'react';
import { Archive, FolderOpen } from 'lucide-react';
import { draftLabels, type DraftStatus } from './useDraft';

export function ProjectSettings({ engine, onEngine, backup, restore, status }: {
  engine: 'html' | 'canvas'; onEngine: (engine: 'html' | 'canvas') => void;
  backup: () => void; restore: () => void; status: DraftStatus;
}) {
  return <section className="studio-panel-stack">
    <h3>ໄຟລ໌ໂປສເຕີ</h3>
    <div role="status">{draftLabels[status]}</div>
    {(status === 'error' || status === 'unavailable') && <button className="studio-button" type="button"
      onClick={() => window.dispatchEvent(new Event('retry-draft'))}>ລອງອີກຄັ້ງ</button>}
    <button className="studio-button" type="button" onClick={backup}><Archive size={17}/> ບັນທຶກໄຟລ໌ສຳຮອງ</button>
    <button className="studio-button" type="button" onClick={restore}><FolderOpen size={17}/> ເປີດໄຟລ໌ສຳຮອງ</button>
    <label className="studio-field">ວິທີສ້າງຮູບ
      <select className="studio-select" value={engine} onChange={e => onEngine(e.target.value === 'html' ? 'html' : 'canvas')}>
        <option value="canvas">Canvas 2D</option><option value="html">HTML (ສຳຮອງ)</option>
      </select>
    </label>
  </section>;
}

export function SaveImageDialog({ url, close }: { url: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return <dialog ref={dialog} className="save-image-dialog" aria-modal="true" aria-labelledby="save-image-label"
    onCancel={e => { e.preventDefault(); close(); }}>
    <p id="save-image-label">ກົດຄ້າງທີ່ຮູບເພື່ອບັນທຶກ</p>
    <img src={url} alt="ໂປສເຕີສຳລັບບັນທຶກ"/>
    <button className="studio-button" type="button" onClick={close}>ປິດ</button>
  </dialog>;
}
