import { describe, expect, it } from 'vitest';
import {
  describePositionEvaluation,
  getEvaluationAtPly,
  getWhiteAdvantagePercent,
} from './evaluationBar';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const BLACK_TO_MOVE_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';

describe('evaluation bar data', () => {
  it('selects the stored evaluation before the first move and after the selected move', () => {
    const analysis = {
      moves: [
        {
          plyNumber: 1,
          evaluationBefore: '15',
          evaluationBeforeType: 'centipawns',
          evaluationAfter: -35,
          evaluationAfterType: 'centipawns',
          evaluationPerspective: 'white',
        },
      ],
    };

    expect(getEvaluationAtPly(analysis, 0)).toEqual({
      value: 15,
      type: 'centipawns',
      perspective: 'white',
    });
    expect(getEvaluationAtPly(analysis, 1)).toEqual({
      value: -35,
      type: 'centipawns',
      perspective: 'white',
    });
    expect(getEvaluationAtPly(analysis, 2)).toBeNull();
  });

  it('tracks the saved evaluation across ten consecutive selected plies', () => {
    const analysis = {
      moves: Array.from({ length: 10 }, (_, index) => ({
        plyNumber: index + 1,
        evaluationAfter: (index + 1) * 10,
        evaluationAfterType: 'centipawns',
        evaluationPerspective: 'white',
      })),
    };

    expect(
      Array.from({ length: 10 }, (_, index) => (
        getEvaluationAtPly(analysis, index + 1)?.value
      )),
    ).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  });

  it('converts black and side-to-move evaluations to White perspective', () => {
    expect(getWhiteAdvantagePercent({
      value: 200,
      type: 'centipawns',
      perspective: 'black',
    }, START_FEN)).toBe(30);
    expect(getWhiteAdvantagePercent({
      value: 200,
      type: 'centipawns',
      perspective: 'side_to_move',
    }, BLACK_TO_MOVE_FEN)).toBe(30);
  });

  it('centres equal evaluations and clamps extreme advantages to readable bounds', () => {
    const whiteEvaluation = (value) => ({
      value,
      type: 'centipawns',
      perspective: 'white',
    });

    expect(getWhiteAdvantagePercent(whiteEvaluation(0), START_FEN)).toBe(50);
    expect(getWhiteAdvantagePercent(whiteEvaluation(900), START_FEN)).toBe(96);
    expect(getWhiteAdvantagePercent(whiteEvaluation(-900), START_FEN)).toBe(4);
  });

  it('maps mate scores safely, including an ambiguous zero using the position FEN', () => {
    expect(getWhiteAdvantagePercent({
      value: 3,
      type: 'mate',
      perspective: 'white',
    }, START_FEN)).toBe(96);
    expect(getWhiteAdvantagePercent({
      value: 0,
      type: 'mate',
      perspective: 'white',
    }, START_FEN)).toBe(4);
    expect(getWhiteAdvantagePercent({
      value: 0,
      type: 'mate',
      perspective: 'white',
    }, BLACK_TO_MOVE_FEN)).toBe(96);
    expect(getWhiteAdvantagePercent({
      value: 0,
      type: 'mate',
      perspective: 'white',
    }, 'invalid')).toBeNull();
  });

  it('does not present an evaluation without a known point of view', () => {
    expect(getEvaluationAtPly({
      moves: [{
        plyNumber: 1,
        evaluationBefore: 0,
        evaluationBeforeType: 'centipawns',
      }],
    }, 0)).toBeNull();
    expect(describePositionEvaluation(null, START_FEN)).toBe(
      'Position evaluation unavailable',
    );
  });
});
