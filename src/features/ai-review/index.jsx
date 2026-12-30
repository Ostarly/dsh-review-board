import { useEffect, useState } from 'react';
import { translator } from '../../i18n/index.js';
import { useVision } from './useVision.js';
import { ReviewDialog } from '../../shared/ReviewDialog.jsx';

function Elapsed({ started, limit, tr }) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSec(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [started]);
  return <span className="pver-elapsed">{tr('review.elapsed', { sec, limit })}</span>;
}

export function VisionPanel(props) {
  const { lang, ready, design, actual, issues, showIssue } = props;
  const tr = translator(lang);
  const { routes, choice, setChoice, state, local, request, cancel } = useVision({ ...props, tr });
  const running = !!state?.started;
  const found = state?.id && issues.find((i) => i.id === state.id);
  const ai = !!routes || running;
  return (
    <>
      <div className="pver-group pver-method">
        <button className="pver-seg" data-active={!ai} aria-pressed={!ai} onClick={cancel}>
          {tr('review.local')}
        </button>
        <button
          className="pver-seg"
          data-active={ai}
          aria-pressed={ai}
          data-action="vision"
          disabled={!ready || ai}
          onClick={() => request(false)}
        >
          {tr('review.ai')}
        </button>
      </div>
      {state && (
        <div className="pver-progress" data-testid="vision-status" data-error={!!state.retry}>
          <strong role="status">{state.message}</strong>
          {state.model && (
            <span className="pver-model" title={state.model}>
              {state.model}
            </span>
          )}
          {running && (
            <>
              <Elapsed key={state.started} {...state} tr={tr} />
              <span className="pver-track" role="progressbar" aria-label={state.message} />
            </>
          )}
          {state.retry && (
            <button className="pver-btn pver-btn-sm" data-action="retry-vision" onClick={() => request(false)}>
              {tr('review.retry')}
            </button>
          )}
          {found && (
            <button className="pver-btn pver-btn-sm" data-action="show-vision" onClick={() => showIssue(found)}>
              {tr('review.show')}
            </button>
          )}
          <button
            className="pver-btn pver-btn-sm"
            data-action={running ? 'cancel-vision' : 'dismiss-vision'}
            onClick={cancel}
          >
            {tr(running ? 'review.cancel' : 'board.close')}
          </button>
        </div>
      )}
      {routes && (
        <ReviewDialog title={tr('board.oneTimeAiReview')} onCancel={cancel}>
          <select
            className="pver-input"
            data-field="model"
            aria-label={tr('board.visionModel')}
            value={choice}
            onChange={(e) => setChoice(e.target.value)}
          >
            <option value="">{tr('board.chooseProviderAndModel')}</option>
            {routes.map(({ model, provider }, i) => (
              <option value={i} key={i}>
                {provider} / {model}
              </option>
            ))}
          </select>
          <div className="pver-previews">
            <img src={design.url} alt={tr('board.design')} />
            <img src={actual.url} alt={tr('board.implementation')} />
          </div>
          <p>{tr('board.consent', { count: local.length })}</p>
          <footer>
            <button className="pver-btn" data-action="cancel-vision" onClick={cancel}>
              {tr('board.cancelAndReturnTo')}
            </button>
            <button
              className="pver-btn"
              data-primary="true"
              data-action="send-vision"
              disabled={choice === ''}
              onClick={() => request(true)}
            >
              {tr('board.confirmAndSendOnce')}
            </button>
          </footer>
        </ReviewDialog>
      )}
    </>
  );
}
