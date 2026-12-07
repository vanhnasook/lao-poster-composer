import { beforeEach, describe, expect, it } from 'vitest';
import { POSTER_TEMPLATES } from '../../src/data/templates';
import { sceneFromTemplate } from '../../src/domain/scene';
import { useEditor } from '../../src/editor/store';
import { updateElement, changePreset, moveLayer } from '../../src/editor/commands';
import { applyBrand } from '../../src/editor/brand';
import { EMPTY_BRAND } from '../../src/domain/brand';

const editor = useEditor.getState;
beforeEach(() => editor().replace(sceneFromTemplate(POSTER_TEMPLATES[0])));

describe('command history', () => {
  it('groups a drag into one undo at pointerup and preserves unaffected layers', () => {
    const before = editor().scene;
    const [first, other] = before.elements;
    for (const x of [30, 42, 55]) editor().execute(updateElement(first.id, { x }), true);
    expect(editor().scene.elements[0].x).toBe(55);
    expect(editor().past).toHaveLength(0);
    expect(editor().revision).toBe(0);
    editor().commitGesture();
    expect(editor().past).toHaveLength(1);
    expect(editor().scene.elements[1]).toBe(other);
    editor().undo();
    expect(editor().scene).toBe(before);
    editor().redo();
    expect(editor().scene.elements[0].x).toBe(55);
  });

  it('discards a canceled gesture and preserves redo after a no-op', () => {
    const before = editor().scene;
    const id = before.elements[0].id;
    editor().execute(updateElement(id, { y: 123 }), true);
    editor().cancelGesture();
    expect(editor().scene).toBe(before);
    editor().execute(updateElement(id, { y: 456 }));
    editor().undo();
    editor().execute(moveLayer(id, 'down'));
    expect(editor().future).toHaveLength(1);
  });

  it('retains 25 commands and invalidates redo on divergent edits', () => {
    const id = editor().scene.elements[0].id;
    for (let x = 10; x <= 40; x++) editor().execute(updateElement(id, { x }));
    expect(editor().past).toHaveLength(25);
    editor().undo();
    editor().execute(updateElement(id, { x: 95 }));
    expect(editor().future).toHaveLength(0);
  });

  it('normalizes Lao spacing and leading at the edit boundary', () => {
    const el = editor().scene.elements.find(item => item.type === 'text')!;
    editor().execute(updateElement(el.id, { text: 'ນ້ຳ', letterSpacing: 2, lineHeight: 1 }));
    expect(editor().scene.elements.find(item => item.id === el.id)).toMatchObject({ lineHeight: 1.28, letterSpacing: 0 });
  });

  it('restores the exact layout and preset in one undo', () => {
    const before = editor().scene;
    editor().execute(changePreset('fb-landscape'));
    expect(editor().scene.presetId).toBe('fb-landscape');
    editor().undo();
    expect(editor().scene).toBe(before);
  });

  it('applies a shop identity once and retains original template copy on undo', () => {
    const before = editor().scene;
    const kit = { ...EMPTY_BRAND, shopName: 'ຮ້ານຂ້ອຍ', phone: '020 12345678' };
    editor().execute(scene => applyBrand(scene, kit));
    editor().execute(scene => applyBrand(scene, kit));
    expect(editor().scene.elements.filter(el => el.id === 'brand-name')).toHaveLength(1);
    expect(editor().scene.elements.find(el => el.id === 'el-contact')).toMatchObject({ text: 'ໂທ 020 12345678' });
    editor().undo();
    editor().undo();
    expect(editor().scene).toBe(before);
  });
});
