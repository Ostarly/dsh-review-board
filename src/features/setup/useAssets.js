import { useState, useRef, useMemo, useEffect } from 'react';
import { getLogicalSize, getCompareLayout } from '../../core/geometry/index.js';
import { disposeAsset } from '../../services/image/index.js';

export function useAssets({ task }) {
  const { designLogicalWidth, actualLogicalWidth, alignByWidth } = task;
  const [designImage, setDesignImage] = useState(null);
  const [actualImage, setActualImage] = useState(null);
  const designRef = useRef(null);
  const actualRef = useRef(null);
  const fileReqRef = useRef({ design: 0, actual: 0 });
  const designLogical = useMemo(
    () => (designImage ? getLogicalSize(designImage, designLogicalWidth) : null),
    [designImage, designLogicalWidth],
  );
  const actualLogical = useMemo(
    () => (actualImage ? getLogicalSize(actualImage, actualLogicalWidth) : null),
    [actualImage, actualLogicalWidth],
  );
  const layout = useMemo(
    () => (designLogical && actualLogical ? getCompareLayout(designLogical, actualLogical, alignByWidth) : null),
    [designLogical, actualLogical, alignByWidth],
  );
  // Keep refs in sync with the latest rendered assets.
  useEffect(() => {
    designRef.current = designImage;
  }, [designImage]);
  useEffect(() => {
    actualRef.current = actualImage;
  }, [actualImage]);
  function clearAssets() {
    fileReqRef.current.design++;
    fileReqRef.current.actual++;
    disposeAsset(designRef.current);
    disposeAsset(actualRef.current);
    designRef.current = null;
    actualRef.current = null;
    setDesignImage(null);
    setActualImage(null);
  }
  useEffect(
    () => () => {
      fileReqRef.current.design++;
      fileReqRef.current.actual++;
      disposeAsset(designRef.current);
      disposeAsset(actualRef.current);
    },
    [],
  );
  return {
    designImage,
    actualImage,
    designLogical,
    actualLogical,
    layout,
    designRef,
    actualRef,
    setDesignImage,
    setActualImage,
    fileReqRef,
    clearAssets,
  };
}
