/** Client half: register the UI Review tab, guide entry and conversation header action. */

import { Board } from '../features/projects/index.jsx';
import { ReviewIcon, GuideIcon } from '../shared/icons.jsx';
import { zh, en } from '../i18n/index.js';
import styles from '../styles/index.js';

const NS = 'presenceUiReview';
const ID = '@local/presence-ui-review';
const KIND = 'ui-review';

export const inject = ['slots', 'locale', 'sidebarRight', 'sidebarRightTabs'];

function HeaderButton({ t, openReview }) {
  return (
    <button
      type="button"
      className="pver-header-action"
      data-testid="pver-header-button"
      title={t('header.open')}
      onClick={openReview}
    >
      <ReviewIcon size={14} />
      <span>{t('header.button')}</span>
    </button>
  );
}

function bindVision(ctx) {
  let connection;
  ctx.inject?.(['connection'], (scope) => {
    scope.effect(() => {
      connection = scope.get('connection');
      return () => {
        connection = undefined;
      };
    });
  });
  async function vision(method, args, signal) {
    if (!connection) throw new Error('No host');
    const result = await connection.rpc.call('/api', `uiReview/${method}`, { args }, signal);
    if (!result?.ok) throw new Error('Vision unavailable');
    return result.value;
  }
  return vision;
}
export function apply(ctx) {
  const vision = bindVision(ctx);
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'presence-ui-review: copy');
  const t = ctx.locale.bind(NS);

  ctx.effect(() => {
    const style = document.createElement('style');
    style.setAttribute('data-presence-ui-review', '');
    style.textContent = styles;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'presence-ui-review: styles');

  ctx.effect(
    () =>
      ctx.sidebarRightTabs.register({
        id: ID,
        kind: KIND,
        multiple: false,
        keepMounted: true,
        priority: 'extension',
        title: () => t('tab.title'),
        guide: [
          {
            id: 'open',
            order: 12,
            title: () => t('guide.title'),
            description: () => t('guide.description'),
            icon: GuideIcon,
          },
        ],
      }),
    'presence-ui-review: tab type',
  );

  ctx.effect(
    () =>
      ctx.slots.inject('sidebar.right.pane.tab', () =>
        ctx.slots.register(
          {
            name: 'sidebar.right.pane.tab',
            key: ID,
            locale: NS,
            inject: (sessionId) => ({
              sessionId,
              vision,
              toggleFullscreen: () => {
                if (ctx.sidebarRight.isFullscreen()) ctx.sidebarRight.exitFullscreen();
                else ctx.sidebarRight.enterFullscreen();
              },
              getLang: () => ctx.locale.getSnapshot?.().active,
            }),
          },
          Board,
        ),
      ),
    'presence-ui-review: tab body',
  );

  ctx.effect(
    () =>
      ctx.slots.inject('conversation.session.header.actions', () =>
        ctx.slots.register(
          {
            name: 'conversation.session.header.actions',
            id: 'presence-ui-review-open',
            order: 30,
            locale: NS,
            inject: () => ({
              openReview: () => ctx.sidebarRight.openTab(KIND),
            }),
          },
          HeaderButton,
        ),
      ),
    'presence-ui-review: header action',
  );
}
