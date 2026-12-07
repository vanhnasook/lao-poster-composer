import { create } from 'zustand';
import { POSTER_TEMPLATES } from '../data/templates';
import { sceneFromTemplate, type Scene } from '../domain/scene';
import type { Edit } from './commands';
export type { Scene } from '../domain/scene';

interface Command {
  before: Scene;
  after: Scene;
}

interface Editor {
  scene: Scene;
  selectedId: string | null;
  past: Command[];
  future: Command[];
  gestureStart: Scene | null;
  revision: number;
  replace: (scene: Scene) => void;
  select: (id: string | null) => void;
  execute: (edit: Edit, transient?: boolean) => void;
  commitGesture: () => void;
  cancelGesture: () => void;
  undo: () => void;
  redo: () => void;
}

function committed(state: Editor, before: Scene, after: Scene) {
  return { scene: after, past: [...state.past.slice(-24), { before, after }], future: [],
    revision: state.revision + 1, gestureStart: null,
    selectedId: after.elements.some(item => item.id === state.selectedId) ? state.selectedId : null };
}

export const useEditor = create<Editor>((set, get) => ({
  scene: sceneFromTemplate(POSTER_TEMPLATES[0]), selectedId: null, past: [], future: [],
  gestureStart: null, revision: 0,
  replace: scene => set({ scene, selectedId: null, past: [], future: [], gestureStart: null, revision: 0 }),
  select: selectedId => set({ selectedId }),
  execute(edit, transient = false) {
    if (!transient) get().commitGesture();
    set(state => {
      const scene = edit(state.scene);
      if (scene === state.scene) return state;
      if (transient) return { scene, gestureStart: state.gestureStart ?? state.scene };
      return committed(state, state.scene, scene);
    });
  },
  commitGesture: () => set(state => state.gestureStart
    ? committed(state, state.gestureStart, state.scene) : state),
  cancelGesture: () => set(state => state.gestureStart
    ? { scene: state.gestureStart, gestureStart: null } : state),
  undo() {
    get().commitGesture();
    set(state => {
      const command = state.past.at(-1);
      if (!command) return state;
      return { scene: command.before, past: state.past.slice(0, -1), future: [...state.future, command],
        selectedId: null, revision: state.revision + 1 };
    });
  },
  redo() {
    get().commitGesture();
    set(state => {
      const command = state.future.at(-1);
      if (!command) return state;
      return { scene: command.after, past: [...state.past, command], future: state.future.slice(0, -1),
        selectedId: null, revision: state.revision + 1 };
    });
  },
}));
