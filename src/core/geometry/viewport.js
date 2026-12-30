export const GAP = 16;
export function computePanels(width, height, gap = GAP) {
  const paneWidth = (width - gap) / 2;
  return {
    paneWidth,
    design: { x: 0, y: 0, width: paneWidth, height },
    actual: { x: paneWidth + gap, y: 0, width: paneWidth, height },
    dividerX: paneWidth + gap / 2,
    gap,
  };
}

export function getSidePaneGeometry(width, height, layout, zoom, panX, panY) {
  const panels = computePanels(width, height, GAP);
  const make = (side, rect) => {
    const pane = panels[side];
    const w = rect.width * zoom;
    const h = rect.height * zoom;
    return {
      side,
      pane,
      logical: rect,
      screen: {
        x: pane.x + pane.width / 2 + panX - w / 2,
        y: pane.y + pane.height / 2 + panY - (layout.height * zoom) / 2,
        width: w,
        height: h,
      },
    };
  };
  return {
    panels,
    design: make('design', layout.designRect),
    actual: make('actual', layout.actualRect),
  };
}

export function getSingleCmpRect(width, height, layout, zoom, panX, panY) {
  return {
    x: width / 2 + panX - (layout.width * zoom) / 2,
    y: height / 2 + panY - (layout.height * zoom) / 2,
    width: layout.width * zoom,
    height: layout.height * zoom,
  };
}

export function getSingleSideRects(width, height, layout, zoom, panX, panY) {
  const cmp = getSingleCmpRect(width, height, layout, zoom, panX, panY);
  const mapSide = (rect) => ({
    x: cmp.x + rect.x * zoom,
    y: cmp.y + rect.y * zoom,
    width: rect.width * zoom,
    height: rect.height * zoom,
  });
  return {
    cmp,
    design: mapSide(layout.designRect),
    actual: mapSide(layout.actualRect),
  };
}

export function screenPointToImage(cx, cy, screenRect, logicalSize) {
  const u = (cx - screenRect.x) / Math.max(1, screenRect.width);
  const v = (cy - screenRect.y) / Math.max(1, screenRect.height);
  return {
    u,
    v,
    inside: u >= 0 && u <= 1 && v >= 0 && v <= 1,
    logical: { x: u * logicalSize.width, y: v * logicalSize.height },
  };
}

export function logicalPointToScreen(point, screenRect, logicalSize) {
  return {
    x: screenRect.x + (point.x / logicalSize.width) * screenRect.width,
    y: screenRect.y + (point.y / logicalSize.height) * screenRect.height,
  };
}

export function normalizedRegionToScreen(region, screenRect) {
  return {
    x: screenRect.x + region.x * screenRect.width,
    y: screenRect.y + region.y * screenRect.height,
    width: region.width * screenRect.width,
    height: region.height * screenRect.height,
  };
}
