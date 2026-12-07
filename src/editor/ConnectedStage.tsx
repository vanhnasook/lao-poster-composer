import type { ComponentProps } from 'react';
import { CanvasStage } from '../components/CanvasStage';
import { InspectorPanel } from '../components/InspectorPanel';
import { getPreset } from '../domain/presets';
import { useEditor } from './store';

type StageProps = Omit<ComponentProps<typeof CanvasStage>, 'elements' | 'preset' | 'background' | 'selectedId'>;
export function ConnectedStage(props: StageProps) {
  const scene = useEditor(state => state.scene);
  const selectedId = useEditor(state => state.selectedId);
  return <CanvasStage {...props} preset={getPreset(scene.presetId)}
    elements={scene.elements} background={scene.background} selectedId={selectedId}/>;
}

type InspectorProps = Omit<ComponentProps<typeof InspectorPanel>, 'selectedElement'>;
export function LiveInspector(props: InspectorProps) {
  const selection = useEditor(state => state.scene.elements.find(el => el.id === state.selectedId) ?? null);
  return <InspectorPanel {...props} selectedElement={selection}/>;
}
