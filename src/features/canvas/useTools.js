import { useState, useEffect } from 'react';

export function useTools({ patchTask }) {
  const [tiled, setTiled] = useState(false);
  const [tool, setTool] = useState('pan');
  const [measure, setMeasure] = useState(null);
  const [rulerStart, setRulerStart] = useState(null);
  const [rulerHover, setRulerHover] = useState(null);
  const [pick, setPick] = useState(null);
  const [dragRect, setDragRect] = useState(null);
  const [dragKind, setDragKind] = useState(null);
  const [flashOn, setFlashOn] = useState(false);
  const [flashSide, setFlashSide] = useState('design');
  // Flash compare timer.
  useEffect(() => {
    if (!flashOn) {
      setFlashSide('design');
      return undefined;
    }
    const timer = setInterval(() => {
      setFlashSide((side) => (side === 'design' ? 'actual' : 'design'));
    }, 380);
    return () => clearInterval(timer);
  }, [flashOn]);

  function changeMode(next) {
    setTiled(next === 'tile');
    if (next !== 'tile') patchTask({ mode: next });
    else setTool('pan');
    if (next !== 'overlay' && next !== 'swipe') setFlashOn(false);
    setRulerStart(null);
    setRulerHover(null);
  }

  function changeTool(next) {
    setTool(next);
    setRulerStart(null);
    setRulerHover(null);
  }

  function resetMeasurements() {
    setTiled(false);
    setMeasure(null);
    setRulerStart(null);
    setRulerHover(null);
    setPick(null);
  }
  return {
    tiled,
    setTiled,
    tool,
    setTool,
    measure,
    setMeasure,
    rulerStart,
    setRulerStart,
    rulerHover,
    setRulerHover,
    pick,
    setPick,
    dragRect,
    setDragRect,
    dragKind,
    setDragKind,
    flashOn,
    setFlashOn,
    flashSide,
    changeMode,
    changeTool,
    resetMeasurements,
  };
}
