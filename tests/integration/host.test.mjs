import test from 'node:test';
import assert from 'node:assert/strict';
import { VisionService } from '../../index.js';
test('Host refuses unconfirmed, cancelled, non-owner and text routes before storing attachments', async () => {
  let saved = 0,
    calls = 0;
  const finding = { kind: 'alignment', role: 'title', target: 'center', box: [0, 0, 1, 0.2] };
  const ctx = {
    invocation: { peer: { principal: { kind: 'owner' } } },
    attachments: {
      async admitPromptContent(parts) {
        saved++;
        return parts;
      },
    },
    llm: {
      listProviders: () => [{ id: 'p' }],
      listModels: async () => [{ id: 'vision' }, { id: 'text' }],
      resolveModelInfo: async (_, id) => ({ inputModalities: id === 'vision' ? ['image'] : ['text'] }),
      prepareCall: async (config) => ({
        config,
        inputModalities: ['image'],
        async *stream(options) {
          calls++;
          assert.equal(options.messages[0].content.length, 3);
          assert.equal(options.tools, undefined);
          yield { type: 'text-delta', text: '[' };
          assert.match(options.system, /implementation/i);
          assert.match(options.system, /status bar/i);
          yield { type: 'text-delta', text: JSON.stringify(finding) + ']' };
        },
      }),
    },
  };
  const service = new VisionService(ctx),
    signal = new AbortController().signal;
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRfcAAAAASUVORK5CYII=';
  const req = { provider: 'p', model: 'vision', images: [png, png], local: [], confirmed: true };
  assert.deepEqual(await service.models(signal), [{ provider: 'p', model: 'vision' }]);
  await assert.rejects(service.inspect({ ...req, confirmed: false }, signal));
  await assert.rejects(service.inspect({ ...req, model: 'text' }, signal));
  await assert.rejects(service.inspect(req, AbortSignal.abort()));
  ctx.invocation.peer.principal.kind = 'guest';
  await assert.rejects(service.inspect(req, signal));
  assert.equal(saved, 0);
  assert.equal(calls, 0);
  ctx.invocation.peer.principal.kind = 'owner';
  assert.deepEqual(await service.inspect(req, signal), [finding]);
  assert.equal(saved, 1);
  assert.equal(calls, 1);
});
