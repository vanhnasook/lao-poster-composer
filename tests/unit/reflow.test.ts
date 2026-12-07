import { describe, expect, it } from 'vitest';
import { FACEBOOK_PRESETS, getPreset } from '../../src/domain/presets';
import { POSTER_TEMPLATES } from '../../src/data/templates';
import { reflowElement } from '../../src/editor/reflow';

describe('preset reflow', () => {
  for (const target of FACEBOOK_PRESETS) {
    it('preserves aspect and margins on ' + target.id + ', including rotated elements', () => {
      for (const template of POSTER_TEMPLATES) {
        const source = getPreset(template.presetId);
        if (source.id === target.id) continue;
        for (const item of template.elements) {
          const r = reflowElement({ ...item, rotation: 25 }, source, target);
          expect(r.width / r.height).toBeCloseTo(item.width / item.height);
          const angle = 25 * Math.PI / 180;
          const halfW = (r.width * Math.cos(angle) + r.height * Math.sin(angle)) / 2;
          const halfH = (r.width * Math.sin(angle) + r.height * Math.cos(angle)) / 2;
          const cx = r.x + r.width / 2;
          const cy = r.y + r.height / 2;
          expect(Math.min(cx - halfW, cy - halfH, target.width - cx - halfW,
            target.height - cy - halfH)).toBeGreaterThan(47.999);
        }
      }
    });
  }
});
