import { useState, useRef, useEffect } from 'react';
import { preview } from '../../services/image/index.js';
import { semanticIssues } from '../../core/review/index.js';
import { measurements, parseFindings } from '../../core/vision/index.js';

const paint = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
async function inspectPair({ layout, vision, route, design, actual, local, lang, signal, step, model }) {
  step('review.prepare');
  await paint();
  signal.throwIfAborted();
  const images = [preview(design), preview(actual)];
  const review = {
    confirmed: true,
    provider: route.provider,
    model: route.model,
    images,
    local: measurements(local),
  };
  step('review.waiting');
  const rows = await vision('inspect', { review }, signal);
  signal.throwIfAborted();
  step('review.checking');
  await paint();
  signal.throwIfAborted();
  return semanticIssues(parseFindings(JSON.stringify(rows), local.length), local, lang, model, layout);
}

function mergeSuggestions(issues, results) {
  const kept = issues.filter(
    (i) => i.source !== 'ai' || i.status !== 'pending' || i.edited || i.originalDescription !== undefined,
  );
  return [...kept, ...results.filter((r) => !kept.some((i) => i.id === r.id))];
}

function locatedMeasurement(i) {
  return i.source === 'diff' && i.status !== 'ignored' && (i.designRegion || i.actualRegion);
}

function resultState(results, model, tr) {
  return {
    model,
    id: results[0]?.id,
    message: results.length ? tr('board.suggestions', { count: results.length }) : tr('review.empty'),
  };
}

export function useVision({ showResults, issues, tr, ready, setIssues, vision, design, actual, layout, lang }) {
  const [routes, setRoutes] = useState(null);
  const [choice, setChoice] = useState('');
  const [state, setState] = useState(null);
  const active = useRef(null);
  const local = issues.filter(locatedMeasurement).slice(0, 80);
  function close() {
    setChoice('');
    setRoutes(null);
  }
  function cancel() {
    const running = active.current;
    running?.abort();
    active.current = null;
    close();
    setState(running ? { message: tr('review.cancelled') } : null);
  }
  useEffect(() => {
    close();
    setState(null);
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [ready, design, actual]);

  async function request(send) {
    if (active.current || !ready || (send && (!choice || !routes?.[choice]))) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    const route = send ? routes[choice] : null;
    const model = route ? `${route.provider} / ${route.model}` : '';
    const started = Date.now();
    const limit = send ? 60 : 15;
    let failure = 'review.failed';
    const step = (key) => {
      if (key === 'review.checking') failure = 'review.invalid';
      setState({ message: tr(key), model, started, limit });
    };
    const timer = setTimeout(() => {
      controller.abort();
      active.current = null;
      setState({ message: tr('board.aiTimedOutLocal'), retry: true, model });
    }, limit * 1000);
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    close();
    try {
      if (!send) {
        step('board.loadingModels');
        const models = await vision('models', {}, signal);
        signal.throwIfAborted();
        if (!Array.isArray(models) || !models.length) {
          failure = 'review.noModels';
          throw new Error('No models');
        }
        setRoutes(models);
        setState(null);
        return;
      }
      const pair = { vision, design, actual, layout, lang };
      const results = await inspectPair({ ...pair, route, local, signal, step, model });
      signal.throwIfAborted();
      setIssues((old) => mergeSuggestions(old, results));
      showResults(results.length > 0);
      setState(resultState(results, model, tr));
    } catch {
      if (!signal.aborted) {
        setState({ message: tr(failure), retry: true, model });
      }
    } finally {
      clearTimeout(timer);
      if (active.current === controller) active.current = null;
    }
  }
  return { routes, choice, setChoice, state, local, request, cancel };
}
