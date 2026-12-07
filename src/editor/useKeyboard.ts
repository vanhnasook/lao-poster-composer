import { useEffect } from 'react';
import { useEditor } from './store';

export function useKeyboard() {
  useEffect(() => {
    function handle(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || document.querySelector('[aria-modal="true"]') ||
          (event.target instanceof HTMLElement && (event.target.isContentEditable ||
            event.target.closest('input, textarea, select')))) return;
      const editor = useEditor.getState();
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (mod && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) editor.redo(); else editor.undo();
      } else if (mod && key === 'y') {
        event.preventDefault();
        editor.redo();
      } else if (editor.selectedId && (key === 'delete' || key === 'backspace')) {
        event.preventDefault();
        editor.execute(scene => ({ ...scene, elements: scene.elements.filter(el => el.id !== editor.selectedId) }));
      }
    }
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, []);
}
