function finiteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function sideToMoveFromFen(fen) {
  const sideToMove = typeof fen === 'string' ? fen.split(' ')[1] : null;
  return sideToMove === 'w' || sideToMove === 'b' ? sideToMove : null;
}

export function getEvaluationAtPly(analysis, plyNumber) {
  if (!Array.isArray(analysis?.moves) || !Number.isInteger(plyNumber) || plyNumber < 0) {
    return null;
  }

  const move = analysis.moves.find(
    (item) => Number(item?.plyNumber) === (plyNumber === 0 ? 1 : plyNumber),
  );
  if (!move) return null;

  const isStartingPosition = plyNumber === 0;
  const value = finiteNumber(
    isStartingPosition ? move.evaluationBefore : move.evaluationAfter,
  );
  const type = isStartingPosition
    ? move.evaluationBeforeType
    : move.evaluationAfterType;
  const perspective = move.evaluationPerspective ?? analysis.evaluationPerspective;

  if (
    value === null ||
    !['centipawns', 'mate'].includes(type) ||
    !['white', 'black', 'side_to_move'].includes(perspective)
  ) {
    return null;
  }

  return { value, type, perspective };
}

function whitePerspectiveValue(evaluation, fen) {
  const value = finiteNumber(evaluation?.value);
  const perspective = evaluation?.perspective;
  if (
    value === null ||
    !['white', 'black', 'side_to_move'].includes(perspective)
  ) {
    return null;
  }

  if (evaluation.type === 'mate' && value === 0) {
    const sideToMove = sideToMoveFromFen(fen);
    if (!sideToMove) return null;
    return sideToMove === 'w' ? -1 : 1;
  }
  if (perspective === 'white') return value;
  if (perspective === 'black') return -value;

  const sideToMove = sideToMoveFromFen(fen);
  if (!sideToMove) return null;
  return sideToMove === 'w' ? value : -value;
}

export function getWhiteAdvantagePercent(evaluation, fen) {
  const whiteValue = whitePerspectiveValue(evaluation, fen);
  if (whiteValue === null) return null;

  if (evaluation.type === 'mate') {
    return whiteValue > 0 ? 96 : 4;
  }
  if (evaluation.type !== 'centipawns') return null;

  return Math.max(4, Math.min(96, 50 + Math.max(-500, Math.min(500, whiteValue)) / 10));
}

export function describePositionEvaluation(evaluation, fen) {
  const whiteValue = whitePerspectiveValue(evaluation, fen);
  if (whiteValue === null) return 'Position evaluation unavailable';
  if (evaluation.type === 'mate') {
    return `Stockfish reports a forced mate for ${whiteValue > 0 ? 'White' : 'Black'}`;
  }

  const magnitude = Math.abs(whiteValue);
  if (magnitude < 25) return 'Position is approximately equal';
  const side = whiteValue > 0 ? 'White' : 'Black';
  if (magnitude < 150) return `${side} has a slight advantage`;
  if (magnitude < 300) return `${side} is clearly better`;
  return `${side} has a decisive advantage`;
}
