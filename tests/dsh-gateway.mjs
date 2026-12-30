import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Exercise the installed SDK and the plugin under test, without configuring a real provider.
export async function checkGateway(cli, image) {
  const load = (id) => import(pathToFileURL(createRequire(cli).resolve(id)));
  const { TypertGatewayService } = await load('@deepseek-ai/dsh-api-gateway');
  const { Context } = await load('@deepseek-ai/cordis');
  const { apply } = await import(pathToFileURL(path.resolve('index.js')));
  const ctx = new Context();
  let calls = 0;
  ctx.provide('typert', {
    local: { get: () => undefined, hasSeen: () => false },
    lookups: { definitions: () => [] },
  });
  ctx.provide('remoteAccess', { decide: () => ({ kind: 'deny' }) });
  ctx.provide('llm', {
    listProviders: () => [{ id: 'test' }],
    listModels: async () => [{ id: 'vision' }],
    resolveModelInfo: async () => ({ inputModalities: ['image'] }),
    prepareCall: async (config) => ({
      config,
      inputModalities: ['image'],
      async *stream(opts) {
        calls++;
        assert.equal(opts.messages[0].content.filter((x) => x.type === 'image').length, 2);
        yield {
          type: 'text-delta',
          text: '[{"kind":"alignment","role":"title","target":"center","box":[0,0,1,1]}]',
        };
      },
    }),
  });
  ctx.provide('attachments', {
    admitPromptContent: async (parts) =>
      parts.map((p) => (p.type === 'text' ? p : { type: 'image', attachment: {} })),
  });
  const scope = ctx.plugin(apply);
  try {
    const gateway = new TypertGatewayService(ctx, {});
    const signal = new AbortController().signal;
    const request = (method, args = {}, kind = 'owner') =>
      gateway.dispatchRpc('uiReview/' + method, { args }, signal, { principal: { kind }, signal });
    await new Promise((resolve) => setImmediate(resolve));
    const route = { provider: 'test', model: 'vision' };
    const review = { ...route, confirmed: true, local: [], images: [image, image] };
    assert.deepEqual((await request('models')).value, [route]);
    assert.equal((await request('inspect', { review })).value?.[0]?.target, 'center');
    assert.equal((await request('models', {}, 'guest')).ok, false);
    assert.equal((await request('inspect', { review }, 'guest')).ok, false);
    assert.equal(calls, 1);
    console.log('Gateway OK · owner / guest · one simulated model call');
  } finally {
    await scope.dispose();
  }
}
