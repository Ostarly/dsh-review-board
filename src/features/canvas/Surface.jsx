import { usePointer } from './usePointer.js';
import { useDrawing } from './useDrawing.js';
import { formatNumber } from '../../core/geometry/index.js';

export function Surface({
  task,
  camera,
  assets,
  shell,
  tools,
  patchTask,
  selection,
  t,
  setIssues,
  analysis,
  theme,
  tiles,
}) {
  const { tool, dragKind, flashOn, flashSide, measure, setMeasure, setRulerStart, setRulerHover, pick } = tools;
  const { mode } = task;
  const { wrapRef, canvasRef } = camera;
  const { diffState } = analysis;
  const { hover, handlePointerDown, handlePointerMove, handlePointerUp, handlePointerCancel, handlePointerLeave } =
    usePointer({ task, camera, assets, shell, tools, patchTask, selection, t, setIssues });
  useDrawing({ camera, task, assets, shell, selection, tools, analysis, theme });
  const toolHint = t(
    `tool.hint${tool === 'pan' ? 'Pan' : tool === 'ruler' ? 'Ruler' : tool === 'pick' ? 'Pick' : 'Mark'}`,
  );
  const hovered = hover && selection.filtered.find((i) => i.id === hover.id);
  const modeLabelKey = `mode.${mode}`;
  return (
    <div className="pver-canvas-wrap" ref={wrapRef}>
      {tiles && (
        <div
          className="pver-inline-tiles"
          onClick={(e) => {
            if (e.target.closest('button')) tools.setTiled(false);
          }}
        >
          {tiles}
        </div>
      )}
      <canvas
        ref={canvasRef}
        className="pver-canvas"
        data-testid="pver-canvas"
        data-tool={tool}
        data-dragging={dragKind || undefined}
        style={hovered ? { cursor: 'pointer' } : undefined}
        aria-label={t('tab.title')}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        onContextMenu={(event) => event.preventDefault()}
      />
      <div className="pver-canvas-hud">
        <span className="pver-chip">{t(modeLabelKey)}</span>
        <span className="pver-chip" data-mark={tool === 'mark'}>
          {tool === 'mark' ? t('review.markHint') : toolHint}
        </span>
        {flashOn && (
          <span className="pver-chip" data-testid="pver-flash-side">
            {t(flashSide === 'design' ? 'canvas.designLabel' : 'canvas.actualLabel')}
          </span>
        )}
        {mode === 'heat' && diffState.status === 'computing' && (
          <span className="pver-chip">{t('heat.computing')}</span>
        )}
      </div>
      {hovered && (
        <div
          className="pver-marker-tip"
          data-testid="marker-tip"
          style={{
            left: Math.max(6, Math.min(hover.x, camera.viewport.width - 238)),
            top: Math.max(
              4,
              Math.min(hover.y >= 75 ? hover.y - 72 : hover.y + hover.height + 6, camera.viewport.height - 76),
            ),
          }}
        >
          <b>
            #{task.issues.indexOf(hovered) + 1} · {t('review.locate')}
          </b>
          <span>{hovered.details?.[hover.part]?.description || hovered.description}</span>
        </div>
      )}
      {selection.selectedIssue && (
        <div
          className="pver-selection-note"
          data-testid="selection-note"
          title={selection.selectedIssue.description}
        >
          #{task.issues.indexOf(selection.selectedIssue) + 1} · {selection.selectedIssue.description}
        </div>
      )}
      <div className="pver-canvas-bottom">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start', minWidth: 0 }}>
          {measure && (
            <div className="pver-readout" data-testid="pver-ruler-readout">
              <span className="pver-chip" style={{ padding: '0 5px' }}>
                {t('ruler.title')}
              </span>
              <span>
                {t('ruler.readout', {
                  dx: formatNumber(measure.m.dx, 1),
                  dy: formatNumber(measure.m.dy, 1),
                  dist: formatNumber(measure.m.dist, 1),
                  native: formatNumber(measure.m.nativeDist, 0),
                })}
              </span>
              <button
                type="button"
                className="pver-btn pver-btn-sm"
                data-action="clear-measure"
                onClick={() => {
                  setMeasure(null);
                  setRulerStart(null);
                  setRulerHover(null);
                }}
              >
                {t('ruler.clear')}
              </button>
            </div>
          )}
          {pick && (
            <div className="pver-readout" data-testid="pver-pick-readout">
              <span className="pver-swatch" style={{ background: pick.hex }} />
              <span>{t('picker.readout', { hex: pick.hex, r: pick.rgb[0], g: pick.rgb[1], b: pick.rgb[2] })}</span>
              <span className="pver-region-note">
                {t('picker.image', {
                  target: t(pick.side === 'design' ? 'tool.targetDesign' : 'tool.targetActual'),
                })}
              </span>
            </div>
          )}
        </div>
        {mode === 'heat' && <div className="pver-heat-note">{t('heat.note')}</div>}
      </div>
    </div>
  );
}
