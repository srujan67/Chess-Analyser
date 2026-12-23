export const PANEL_RESIZE_LIMITS = Object.freeze({
  minCoachWidth: 240,
  maxCoachWidth: 520,
  minMovesWidth: 200,
  maxMovesWidth: 420,
  totalFlex: 1.7,
});

export function getPanelWidthBounds(panelTotalWidth) {
  if (!Number.isFinite(panelTotalWidth)) return null;

  const minCoachWidth = Math.max(
    PANEL_RESIZE_LIMITS.minCoachWidth,
    panelTotalWidth - PANEL_RESIZE_LIMITS.maxMovesWidth,
  );
  const maxCoachWidth = Math.min(
    PANEL_RESIZE_LIMITS.maxCoachWidth,
    panelTotalWidth - PANEL_RESIZE_LIMITS.minMovesWidth,
  );

  if (minCoachWidth > maxCoachWidth) return null;
  return { minCoachWidth, maxCoachWidth };
}

export function resizePanelWidths(startCoachWidth, panelTotalWidth, deltaX) {
  const bounds = getPanelWidthBounds(panelTotalWidth);
  if (!bounds || !Number.isFinite(startCoachWidth) || !Number.isFinite(deltaX)) {
    return null;
  }

  const coachWidth = Math.max(
    bounds.minCoachWidth,
    Math.min(bounds.maxCoachWidth, startCoachWidth + deltaX),
  );
  return {
    coachWidth,
    movesWidth: panelTotalWidth - coachWidth,
  };
}

export function getPanelFlexWeights(coachWidth, panelTotalWidth) {
  if (
    !Number.isFinite(coachWidth) ||
    !Number.isFinite(panelTotalWidth)
  ) {
    return null;
  }

  const bounds = getPanelWidthBounds(panelTotalWidth);
  if (
    !bounds ||
    coachWidth < bounds.minCoachWidth ||
    coachWidth > bounds.maxCoachWidth
  ) {
    return null;
  }

  const flexiblePanelWidth = panelTotalWidth
    - PANEL_RESIZE_LIMITS.minCoachWidth
    - PANEL_RESIZE_LIMITS.minMovesWidth;
  if (flexiblePanelWidth <= 0) return null;

  const coachFlex = Number(
    (
      PANEL_RESIZE_LIMITS.totalFlex
      * ((coachWidth - PANEL_RESIZE_LIMITS.minCoachWidth) / flexiblePanelWidth)
    ).toFixed(3),
  );
  return {
    coach: coachFlex,
    moves: Number((PANEL_RESIZE_LIMITS.totalFlex - coachFlex).toFixed(3)),
  };
}
