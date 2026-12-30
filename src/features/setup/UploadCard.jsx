import { UploadIcon } from '../../shared/icons.jsx';
import { formatNumber } from '../../core/geometry/index.js';

export function UploadCard({ addVersions, assets, slot, upload, shell, t }) {
  const { designImage, actualImage, designLogical, actualLogical } = assets;
  const {
    designInputRef,
    actualInputRef,
    activeSlot,
    dragOverSlot,
    setActiveSlot,
    setDragOverSlot,
    acceptFile,
    pasteFromClipboard,
    removeImage,
  } = upload;
  const { focusRoot } = shell;
  const designPreviewUrl = designImage?.url;
  const actualPreviewUrl = actualImage?.url;
  const asset = slot === 'design' ? designImage : actualImage;
  const logical = slot === 'design' ? designLogical : actualLogical;
  const url = slot === 'design' ? designPreviewUrl : actualPreviewUrl;
  const inputRef = slot === 'design' ? designInputRef : actualInputRef;
  const titleKey = slot === 'design' ? 'upload.design' : 'upload.actual';
  const multiple = !!(slot === 'actual' && designImage && addVersions);
  function accept(files) {
    if (!files?.length) return;
    if (multiple && files.length > 1) addVersions([...files]);
    else acceptFile(files[0], slot);
  }
  return (
    <div
      key={slot}
      className="pver-card"
      data-slot={slot}
      data-testid={`pver-card-${slot}`}
      data-active={activeSlot === slot}
      data-drag={dragOverSlot === slot}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('button,input')) return;
        setActiveSlot(slot);
        focusRoot();
        if (!asset && event.target.closest('.pver-card-body')) inputRef.current?.click();
      }}
      onDragOver={(event) => {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
        if (dragOverSlot !== slot) setDragOverSlot(slot);
      }}
      onDragLeave={(event) => {
        if (!(event.currentTarget instanceof Element) || !event.currentTarget.contains(event.relatedTarget)) {
          setDragOverSlot(null);
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setDragOverSlot(null);
        setActiveSlot(slot);
        accept(event.dataTransfer?.files);
      }}
    >
      <div className="pver-card-head">
        <span>{t(titleKey)}</span>
        <span className="pver-card-tag">
          {asset ? t('upload.ready') : activeSlot === slot ? t('upload.pasteTarget') : ''}
        </span>
      </div>
      <div className="pver-card-body">
        {asset ? (
          <img className="pver-card-preview" src={url} alt={asset.name} />
        ) : (
          <>
            <UploadIcon size={24} className="pver-card-empty-icon" />
            <div className="pver-card-empty-title">{t('upload.dropTitle')}</div>
            <div className="pver-card-empty-sub">{multiple ? t('review.multiple') : t('upload.dropHint')}</div>
          </>
        )}
      </div>
      {asset && logical && (
        <div className="pver-card-info">
          {asset.name ? `${asset.name} · ` : ''}
          {t('upload.imageInfo', {
            width: asset.width,
            height: asset.height,
            lw: formatNumber(logical.width, 1),
            lh: formatNumber(logical.height, 1),
            scale: formatNumber(logical.scale, 1),
          })}
        </div>
      )}
      <div className="pver-card-foot">
        <input
          ref={inputRef}
          type="file"
          multiple={multiple}
          accept="image/png,image/jpeg,image/webp"
          style={{ display: 'none' }}
          data-testid={`pver-input-${slot}`}
          onChange={(event) => {
            setActiveSlot(slot);
            accept(event.target.files);
            event.target.value = '';
          }}
        />
        <button
          type="button"
          className="pver-btn"
          data-action="choose"
          data-slot={slot}
          onClick={(event) => {
            event.stopPropagation();
            setActiveSlot(slot);
            inputRef.current?.click();
          }}
        >
          {asset ? t('upload.replace') : t('upload.choose')}
        </button>
        <button
          type="button"
          className="pver-btn"
          data-action="paste"
          data-slot={slot}
          onClick={(event) => {
            event.stopPropagation();
            pasteFromClipboard(slot);
          }}
        >
          {t('upload.pasteButton')}
        </button>
        {asset && (
          <button
            type="button"
            className="pver-btn pver-btn-danger"
            data-action="remove"
            data-slot={slot}
            onClick={(event) => {
              event.stopPropagation();
              removeImage(slot);
            }}
          >
            {t('upload.remove')}
          </button>
        )}
      </div>
    </div>
  );
}
