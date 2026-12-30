import { UploadCard } from './UploadCard.jsx';
import { normalizeLogicalWidth } from '../../core/geometry/index.js';

export function Setup({ addVersions, t, upload, assets, shell, task, updateSettings, enterWorkspace }) {
  const { activeSlot } = upload;
  const { designLogicalWidth, actualLogicalWidth, platform, ignoreTop, ignoreBottom, alignByWidth } = task;
  const { designImage, actualImage } = assets;
  const empty = !designImage && !actualImage;
  return (
    <div className="pver-setup" data-empty={empty}>
      <div className="pver-intake">
        {empty && (
          <div className="pver-start">
            <div className="pver-pair" aria-hidden="true">
              <i />
              <i />
            </div>
            <strong>{t('review.ready')}</strong>
            <p>{t('review.steps')}</p>
          </div>
        )}
        <div className="pver-setup-head">
          <div className="pver-setup-title">{t('upload.title')}</div>
          <div className="pver-hint">
            {t('upload.pasteHint', { target: t(activeSlot === 'design' ? 'upload.design' : 'upload.actual') })}
          </div>
        </div>
        <div className="pver-hint">{t('upload.hint')}</div>
        <div className="pver-cards">
          {<UploadCard assets={assets} slot={'design'} upload={upload} shell={shell} t={t} />}
          {
            <UploadCard
              addVersions={addVersions}
              assets={assets}
              slot={'actual'}
              upload={upload}
              shell={shell}
              t={t}
            />
          }{' '}
        </div>
        {empty && (
          <button
            className="pver-btn"
            data-primary="true"
            data-action="start-design"
            onClick={() => upload.designInputRef.current.click()}
          >
            {t('review.uploadDesign')}
          </button>
        )}
      </div>
      {!empty && (
        <>
          <div className="pver-calib">
            <div className="pver-calib-title">{t('upload.calibration')}</div>
            <label className="pver-field">
              {t('upload.designLogical')}
              <input
                className="pver-input"
                type="number"
                min="1"
                step="1"
                data-field="designWidth"
                value={designLogicalWidth}
                onChange={(event) =>
                  updateSettings({
                    designLogicalWidth: normalizeLogicalWidth(event.target.value, designLogicalWidth),
                  })
                }
              />
            </label>
            <label className="pver-field">
              {t('upload.actualLogical')}
              <input
                className="pver-input"
                type="number"
                min="1"
                step="1"
                data-field="actualWidth"
                value={actualLogicalWidth}
                onChange={(event) =>
                  updateSettings({
                    actualLogicalWidth: normalizeLogicalWidth(event.target.value, actualLogicalWidth),
                  })
                }
              />
            </label>
            <label className="pver-field">
              {t('upload.platform')}
              <select
                className="pver-input"
                data-field="platform"
                value={platform}
                onChange={(event) => updateSettings({ platform: event.target.value })}
              >
                <option value="ios">{t('upload.platform.ios')}</option>
                <option value="android">{t('upload.platform.android')}</option>
                <option value="web">{t('upload.platform.web')}</option>
                <option value="unknown">{t('upload.platform.unknown')}</option>
              </select>
            </label>
            <label className="pver-field">
              {t('upload.ignoreTop')}
              <input
                className="pver-input"
                type="number"
                min="0"
                step="1"
                data-field="ignoreTop"
                value={ignoreTop}
                onChange={(event) => updateSettings({ ignoreTop: Number(event.target.value) || 0 })}
              />
            </label>
            <label className="pver-field">
              {t('upload.ignoreBottom')}
              <input
                className="pver-input"
                type="number"
                min="0"
                step="1"
                data-field="ignoreBottom"
                value={ignoreBottom}
                onChange={(event) => updateSettings({ ignoreBottom: Number(event.target.value) || 0 })}
              />
            </label>
            <label className="pver-check">
              <input
                type="checkbox"
                data-field="align"
                checked={alignByWidth}
                onChange={(event) => updateSettings({ alignByWidth: event.target.checked })}
              />
              <span>{t('upload.alignByWidth')}</span>
            </label>
          </div>
          <div className="pver-setup-actions">
            <button
              type="button"
              className="pver-btn"
              data-action="enter"
              data-primary="true"
              disabled={!designImage || !actualImage}
              title={!designImage || !actualImage ? t('upload.needBoth') : undefined}
              onClick={enterWorkspace}
            >
              {t('upload.enter')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
