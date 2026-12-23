const CLASSIFICATION_PRESENTATION = Object.freeze({
  best_or_acceptable: {
    label: 'Best or acceptable',
    symbol: '✓',
    style: 'good',
  },
  inaccuracy: {
    label: 'Inaccuracy',
    symbol: '?!',
    style: 'inaccuracy',
  },
  mistake: {
    label: 'Mistake',
    symbol: '?',
    style: 'mistake',
  },
  blunder: {
    label: 'Blunder',
    symbol: '??',
    style: 'blunder',
  },
});

export function getClassificationPresentation(classification) {
  return CLASSIFICATION_PRESENTATION[classification] ?? null;
}
