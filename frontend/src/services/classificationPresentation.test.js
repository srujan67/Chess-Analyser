import { describe, expect, it } from 'vitest';
import { getClassificationPresentation } from './classificationPresentation';

describe('getClassificationPresentation', () => {
  it('provides consistent symbols, labels, and styles for supported classifications', () => {
    expect(getClassificationPresentation('best_or_acceptable')).toEqual({
      label: 'Best or acceptable',
      symbol: '✓',
      style: 'good',
    });
    expect(getClassificationPresentation('inaccuracy')).toEqual({
      label: 'Inaccuracy',
      symbol: '?!',
      style: 'inaccuracy',
    });
    expect(getClassificationPresentation('mistake')).toEqual({
      label: 'Mistake',
      symbol: '?',
      style: 'mistake',
    });
    expect(getClassificationPresentation('blunder')).toEqual({
      label: 'Blunder',
      symbol: '??',
      style: 'blunder',
    });
  });

  it('does not expose unsupported classification labels', () => {
    expect(getClassificationPresentation('brilliant')).toBeNull();
  });
});
