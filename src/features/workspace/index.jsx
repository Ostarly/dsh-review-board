import { translator } from '../../i18n/index.js';
import { useTask, initialTask } from './useTask.js';
import { useShell } from './useShell.js';
import { useAssets, useUpload, useCalibration, Setup } from '../setup/index.jsx';
import { useCamera, useTools, Toolbar, Surface } from '../canvas/index.jsx';
import { useSelection, IssueList } from '../issues/index.jsx';
import { useAnalysis } from './useAnalysis.js';
import { useSession } from './useSession.js';
import { useExport } from './useExport.js';
import { useJump } from './useJump.js';
import { isEditableTarget } from '../../services/image/index.js';
import { Header } from './Header.jsx';
const defaultUseTabInfo = () => ({
  sidebar: { expanded: true, fullscreen: false },
  panel: { id: 'local', isFloating: false },
  tab: { id: 'local-tab', visible: true },
});

export function ReviewPanel({
  t: tProp,
  useTabInfo = defaultUseTabInfo,
  toggleFullscreen,
  getLang,
  sessionId,
  controller,
  onSnapshot,
  vision,
  theme,
  jump,
  onJump,
}) {
  const t = typeof tProp === 'function' ? tProp : (key) => key;
  const tabInfo = useTabInfo();
  const currentLang = () => {
    try {
      const value = typeof getLang === 'function' ? getLang() : 'zh';
      return String(value || 'zh')
        .toLowerCase()
        .startsWith('zh')
        ? 'zh'
        : 'en';
    } catch {
      return 'zh';
    }
  };

  const tr = translator(currentLang());
  const { task, patchTask, setIssues, removeIssue } = useTask(sessionId);
  const shell = useShell();
  const assets = useAssets({ task });
  const { layout } = assets;
  const {
    markUserAction,
    userActionSeqRef,
    showToast,
    setError,
    focusRoot,
    rootRef,
    isNarrow,
    handleRootMouseDown,
    error,
    toast,
  } = shell;
  const camera = useCamera({ task, layout });
  const tools = useTools({ patchTask });
  const selection = useSelection({ task, markUserAction, setIssues, camera });
  const analysis = useAnalysis({ patchTask, setIssues, task, selection, assets, currentLang });
  const { restored, saveState } = useSession({
    sessionId,
    userActionSeqRef,
    patchTask,
    assets,
    camera,
    task,
    onSnapshot,
    controller,
  });
  const upload = useUpload({
    markUserAction,
    assets,
    patchTask,
    analysis,
    tools,
    task,
    camera,
    showToast,
    t,
    setError,
    focusRoot,
    tabInfo,
    rootRef,
  });
  const { updateSettings, enterWorkspace } = useCalibration({
    markUserAction,
    patchTask,
    analysis,
    tools,
    task,
    camera,
    assets,
    isNarrow,
    setError,
  });
  const reports = useExport({ task, showToast, t, currentLang, assets });
  useJump({ jump, restored, assets, task, enterWorkspace, analysis, camera, selection, rootRef, onJump });

  const { view, mode } = task;
  const { unfocus } = selection;
  const { fitView } = camera;
  const { runDiff } = analysis;
  function handleClear() {
    shell.markUserAction();
    if (!window.confirm(t('confirm.clear'))) return;
    assets.clearAssets();
    analysis.resetAnalysis();
    selection.resetSelection();
    tools.resetMeasurements();
    tools.setTool('pan');
    tools.setFlashOn(false);
    shell.setError(null);
    upload.setActiveSlot('design');
    camera.userAdjustedRef.current = false;
    patchTask(initialTask(sessionId));
    shell.showToast(t('storage.cleared'));
  }
  return (
    <div
      inert={!restored}
      ref={rootRef}
      className="pver-root"
      tabIndex={0}
      data-testid="pver-root"
      data-view={view}
      data-mode={mode}
      onMouseDown={handleRootMouseDown}
      onPointerDownCapture={markUserAction}
      onKeyDownCapture={(event) => {
        markUserAction();
        if (
          view !== 'workspace' ||
          isEditableTarget(event.target) ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey
        )
          return;
        if (event.key === 'Escape') unfocus();
        if (event.key === '0') fitView();
        if (event.key.toLowerCase() === 'r') runDiff();
      }}
      onInputCapture={markUserAction}
    >
      <Header
        task={task}
        patchTask={patchTask}
        t={t}
        toggleFullscreen={toggleFullscreen}
        handleClear={handleClear}
        error={error}
        setError={setError}
      />
      {view === 'setup' ? (
        <Setup
          t={t}
          upload={upload}
          assets={assets}
          shell={shell}
          task={task}
          updateSettings={updateSettings}
          enterWorkspace={enterWorkspace}
        />
      ) : (
        <div className="pver-workspace">
          <Toolbar
            tools={tools}
            task={task}
            vision={vision}
            assets={assets}
            setIssues={setIssues}
            analysis={analysis}
            currentLang={currentLang}
            shell={shell}
            t={t}
            patchTask={patchTask}
            camera={camera}
          />
          <div className="pver-main">
            <Surface
              task={task}
              camera={camera}
              assets={assets}
              shell={shell}
              tools={tools}
              patchTask={patchTask}
              selection={selection}
              t={t}
              setIssues={setIssues}
              analysis={analysis}
              theme={theme}
            />
            <IssueList
              task={task}
              analysis={analysis}
              t={t}
              tr={tr}
              selection={selection}
              camera={camera}
              assets={assets}
              currentLang={currentLang}
              shell={shell}
              removeIssue={removeIssue}
              patchTask={patchTask}
              reports={reports}
              saveState={saveState}
            />
          </div>
        </div>
      )}
      {toast && (
        <div className="pver-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
