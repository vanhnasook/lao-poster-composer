import { useEffect, useState } from 'react';
import { loadDraft, saveDraft } from '../storage';
import { useEditor, type Scene } from './store';

export type DraftStatus = 'loading' | 'ready' | 'saving' | 'saved' | 'error' | 'unavailable';

export function useDraft() {
  const [status, setStatus] = useState<DraftStatus>('loading');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    let dirty: Scene | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let writing = false;
    let dispose = () => {};
    async function flush() {
      if (writing || !dirty) return;
      writing = true;
      if (active) setStatus('saving');
      while (dirty) {
        const pending = dirty;
        dirty = undefined;
        try {
          await saveDraft(pending);
        } catch {
          dirty ??= pending;
          if (active) setStatus('error');
          writing = false;
          return;
        }
      }
      writing = false;
      if (active) setStatus('saved');
    }
    async function start() {
      // Hydrate before enabling writes. A failed read must never overwrite an existing draft.
      const draft = await loadDraft();
      if (!active) return;
      if (draft) useEditor.getState().replace(draft);
      setStatus('ready');
      dispose = useEditor.subscribe((state, previous) => {
        if (state.revision === previous.revision) return;
        dirty = state.scene;
        setStatus('saving');
        clearTimeout(timer);
        timer = setTimeout(() => void flush(), 800);
      });
    }
    const onHide = () => { if (document.visibilityState === 'hidden') void flush(); };
    void start().catch(() => { if (active) setStatus('unavailable'); });
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    const retryWrite = () => { if (dirty) void flush(); else setRetry(value => value + 1); };
    window.addEventListener('retry-draft', retryWrite);
    return () => {
      active = false;
      dispose();
      clearTimeout(timer);
      void flush();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('retry-draft', retryWrite);
    };
  }, [retry]);
  return status;
}

export const draftLabels: Record<DraftStatus, string> = {
  loading: 'ກຳລັງເປີດສະບັບຮ່າງ…', ready: 'ພ້ອມແກ້ໄຂ', saving: 'ກຳລັງບັນທຶກ…',
  saved: 'ບັນທຶກໃນເຄື່ອງແລ້ວ', error: 'ບັນທຶກໃນເຄື່ອງບໍ່ໄດ້', unavailable: 'ເປີດສະບັບຮ່າງບໍ່ໄດ້',
};

