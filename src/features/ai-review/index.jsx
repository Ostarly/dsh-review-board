import { translator } from '../../i18n/index.js';
import { useVision } from './useVision.js';
export function VisionPanel({ vision, design, actual, issues, setIssues, lang, ready, notify }) {
  const tr = translator(lang);
  const { routes, choice, setChoice, progress, local, request, cancel } = useVision({
    issues,
    tr,
    ready,
    notify,
    vision,
    design,
    actual,
    lang,
    setIssues,
  });
  return (
    <>
      <button
        className="pver-btn pver-btn-sm"
        data-action="vision"
        disabled={!ready}
        onClick={() => request(false)}
      >
        {tr('board.localTryAi')}
      </button>
      {(routes || progress) && (
        <div
          className="pver-vision"
          role="dialog"
          aria-modal="true"
          onKeyDown={(e) => {
            if (e.key === 'Escape') cancel();
          }}
        >
          <strong>{progress || tr('board.oneTimeAiReview')}</strong>
          {routes && !progress && (
            <>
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
              <div>
                <img src={design.url} alt={tr('board.design')} />
                <img src={actual.url} alt={tr('board.implementation')} />
              </div>
              <p>{tr('board.consent', { count: local.length })}</p>
              <button
                className="pver-btn"
                data-action="send-vision"
                disabled={choice === ''}
                onClick={() => request(true)}
              >
                {tr('board.confirmAndSendOnce')}
              </button>
            </>
          )}
          <button autoFocus className="pver-btn" data-action="cancel-vision" onClick={cancel}>
            {tr('board.cancelAndReturnTo')}
          </button>
        </div>
      )}
    </>
  );
}
