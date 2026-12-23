import { describe, expect, it } from 'vitest';
import {
  getPanelFlexWeights,
  getPanelWidthBounds,
  resizePanelWidths,
} from './panelResize';

describe('panel resizing', () => {
  it('transfers width between Coach and Moves while keeping their total fixed', () => {
    expect(resizePanelWidths(300, 550, -80)).toEqual({
      coachWidth: 240,
      movesWidth: 310,
    });
    expect(resizePanelWidths(300, 550, 80)).toEqual({
      coachWidth: 350,
      movesWidth: 200,
    });
  });

  it('clamps both panels to usable minimum and maximum widths', () => {
    expect(getPanelWidthBounds(700)).toEqual({
      minCoachWidth: 280,
      maxCoachWidth: 500,
    });
    expect(resizePanelWidths(350, 700, -500)).toEqual({
      coachWidth: 280,
      movesWidth: 420,
    });
    expect(resizePanelWidths(350, 700, 500)).toEqual({
      coachWidth: 500,
      movesWidth: 200,
    });
  });

  it('keeps the combined grid flex weight constant when applying a split', () => {
    const weights = getPanelFlexWeights(350, 550);
    expect(weights.coach + weights.moves).toBeCloseTo(1.7);
    expect(getPanelFlexWeights(240, 440)).toBeNull();
    expect(getPanelFlexWeights(0, 0)).toBeNull();
  });
});
