import { useState, useRef, useEffect } from 'react';
import { preview } from '../../services/image/index.js';
import { semanticIssues } from '../../core/review/index.js';
import { measurements, parseFindings } from '../../core/vision/index.js';

async function inspectPair(vision, { provider, model }, design, actual, local, lang, signal) {
  const review = {
    confirmed: true,
    provider,
    model,
    images: [preview(design), preview(actual)],
    local: measurements(local),
  };
  const rows = await vision('inspect', { review }, signal);
  signal.throwIfAborted();
  return semanticIssues(parseFindings(JSON.stringify(rows), local.length), local, lang, `${provider} / ${model}`);
}
export function useVision({ issues, tr, ready, notify, vision, design, actual, lang, setIssues }) {
  const [routes, setRoutes] = useState(null);
  const [choice, setChoice] = useState('');
  const [progress, setProgress] = useState('');
  const active = useRef(null);
  const local = issues.filter((i) => i.source === 'diff' && i.status !== 'ignored').slice(0, 80);
  const fallback = tr('board.aiUnavailableLocalResults');
  function cancel() {
    active.current?.abort();
    active.current = null;
    setChoice('');
    setProgress('');
    setRoutes(null);
  }
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!ready) cancel();
  }, [ready]);
  async function request(send) {
    if (active.current || !ready) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    const timer = setTimeout(
      () => {
        if (active.current === controller) {
          cancel();
          notify(tr('board.aiTimedOutLocal'));
        }
      },
      send ? 60000 : 15000,
    );
    setProgress(send ? tr('board.reviewing') : tr('board.loadingModels'));
    try {
      if (!send) {
        const models = await vision('models', {}, signal);
        signal.throwIfAborted();
        if (!Array.isArray(models) || !models.length) throw new Error('No models');
        setRoutes(models);
        return;
      }
      const results = await inspectPair(vision, routes[Number(choice)], design, actual, local, lang, signal);
      signal.throwIfAborted();
      setIssues((old) => {
        const kept = old.filter((i) => i.source !== 'ai' || i.status !== 'pending');
        return [...kept, ...results.filter((r) => !kept.some((i) => i.id === r.id))];
      });
      notify(tr('board.suggestions', { count: results.length }));
      cancel();
    } catch {
      if (!signal.aborted) {
        cancel();
        notify(fallback);
      }
    } finally {
      clearTimeout(timer);
      if (active.current === controller) {
        active.current = null;
        setProgress('');
      }
    }
  }

  return { routes, choice, setChoice, progress, local, request, cancel };
}
