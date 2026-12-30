import { VisionPanel } from '../ai-review/index.jsx';
import { PointerIcon, RulerIcon, PipetteIcon, MarkIcon, FitIcon } from '../../shared/icons.jsx';

export function Toolbar({
  tools,
  task,
  vision,
  assets,
  setIssues,
  analysis,
  currentLang,
  shell,
  t,
  patchTask,
  camera,
}) {
  const { tool, changeMode, changeTool, flashOn, setFlashOn } = tools;
  const { mode, issues, toolTarget, opacity } = task;
  const { designImage, actualImage } = assets;
  const { diffState } = analysis;
  const { showToast } = shell;
  const { zoomBy, resetZoom, zoom, fitView } = camera;
  const showTargetToggle = tool !== 'pan' && mode !== 'annotate' && mode !== 'side' && mode !== 'swipe';
  return (
    <div className="pver-toolbar">
      <VisionPanel
        vision={vision}
        design={designImage}
        actual={actualImage}
        issues={issues}
        setIssues={setIssues}
        ready={diffState.status === 'done'}
        lang={currentLang()}
        notify={showToast}
      />

      <div className="pver-group" role="group" aria-label={t('upload.title')}>
        {['side', 'overlay', 'swipe', 'heat', 'annotate'].map((item) => (
          <button
            key={item}
            type="button"
            className="pver-seg"
            data-mode={item}
            data-active={mode === item}
            onClick={() => changeMode(item)}
          >
            {t(`mode.${item}`)}
          </button>
        ))}
      </div>
      <div className="pver-group" role="group">
        <button
          type="button"
          className="pver-seg"
          data-tool="pan"
          data-active={tool === 'pan'}
          onClick={() => changeTool('pan')}
          title={t('tool.pan')}
        >
          <PointerIcon size={13} />
          {t('tool.pan')}
        </button>
        <button
          type="button"
          className="pver-seg"
          data-tool="ruler"
          data-active={tool === 'ruler'}
          onClick={() => changeTool('ruler')}
          title={t('tool.ruler')}
        >
          <RulerIcon size={13} />
          {t('tool.ruler')}
        </button>
        <button
          type="button"
          className="pver-seg"
          data-tool="pick"
          data-active={tool === 'pick'}
          onClick={() => changeTool('pick')}
          title={t('tool.pick')}
        >
          <PipetteIcon size={13} />
          {t('tool.pick')}
        </button>
        <button
          type="button"
          className="pver-seg"
          data-tool="mark"
          data-active={tool === 'mark'}
          onClick={() => changeTool('mark')}
          title={t('tool.mark')}
        >
          <MarkIcon size={13} />
          {t('tool.mark')}
        </button>
      </div>
      {showTargetToggle && (
        <div className="pver-group" role="group" aria-label={t('tool.target')}>
          <button
            type="button"
            className="pver-seg"
            data-target="design"
            data-active={toolTarget === 'design'}
            onClick={() => patchTask({ toolTarget: 'design' })}
          >
            {t('tool.targetDesign')}
          </button>
          <button
            type="button"
            className="pver-seg"
            data-target="actual"
            data-active={toolTarget === 'actual'}
            onClick={() => patchTask({ toolTarget: 'actual' })}
          >
            {t('tool.targetActual')}
          </button>
        </div>
      )}
      {mode === 'overlay' && (
        <label className="pver-opacity">
          {t('overlay.opacity')}
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            data-field="opacity"
            value={opacity}
            onChange={(event) => patchTask({ opacity: Number(event.target.value) })}
          />
          <span>{opacity}%</span>
        </label>
      )}
      {mode === 'overlay' || mode === 'swipe' ? (
        <button
          type="button"
          className="pver-btn pver-btn-sm"
          data-action="flash"
          data-active={flashOn}
          onClick={() => setFlashOn((value) => !value)}
          title={t('flash.toggle')}
        >
          {t('flash.toggle')}
        </button>
      ) : null}
      <div className="pver-toolbar-spacer" />
      <div className="pver-group" role="group">
        <button
          type="button"
          className="pver-seg"
          data-action="zoom-out"
          onClick={() => zoomBy(1 / 1.25)}
          title={t('zoom.out')}
        >
          −
        </button>
        <button
          type="button"
          className="pver-seg"
          data-action="zoom-reset"
          onClick={resetZoom}
          title={t('zoom.reset')}
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          className="pver-seg"
          data-action="zoom-in"
          onClick={() => zoomBy(1.25)}
          title={t('zoom.in')}
        >
          +
        </button>
      </div>
      <button
        type="button"
        className="pver-btn pver-btn-sm"
        data-action="fit"
        onClick={fitView}
        title={t('common.fit')}
      >
        <FitIcon size={12} />
        {t('common.fit')}
      </button>
    </div>
  );
}
