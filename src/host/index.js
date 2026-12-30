import { instruction, parseFindings, validMeasurements } from '../core/vision/index.js';

const serviceKey = 'uiReview';
function requireOwner(ctx) {
  if (ctx.invocation?.peer?.principal?.kind !== 'owner') throw new Error('Owner required');
}
function validPreview(data) {
  if (
    typeof data !== 'string' ||
    data.length > 5000000 ||
    !data.startsWith('iVBORw0KGgo') ||
    !/^[A-Za-z0-9+/]+=*$/.test(data)
  )
    return false;
  const header = Buffer.from(data.slice(0, 32), 'base64');
  return (
    header.length === 24 &&
    [16, 20].every((offset) => header.readUInt32BE(offset) > 0 && header.readUInt32BE(offset) <= 960)
  );
}

export class VisionService {
  constructor(ctx) {
    this.ctx = ctx;
    this.typertRemote = Object.freeze({ service: this, serviceKey, namespace: serviceKey });
  }
  async models(signal) {
    requireOwner(this.ctx);
    const { llm } = this.ctx;
    const routes = [];
    for (const { id: provider } of llm.listProviders()) {
      signal.throwIfAborted();
      const models = await llm.listModels(provider).catch(() => []);
      for (const { id: model, inputModalities } of models) {
        if (inputModalities && !inputModalities.includes('image')) continue;
        signal.throwIfAborted();
        const info = await llm.resolveModelInfo(provider, model, signal).catch(() => null);
        if (info?.inputModalities?.includes('image')) routes.push({ provider, model });
      }
    }
    return routes;
  }
  async inspect(review, signal) {
    requireOwner(this.ctx);
    const { confirmed, provider, model, images, local } = review || {};
    if (
      confirmed !== true ||
      !Array.isArray(images) ||
      images.length !== 2 ||
      !images.every(validPreview) ||
      !validMeasurements(local)
    )
      throw new Error('Invalid review');
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(60000)]);
    const routes = await this.models(deadline);
    if (!routes.some((route) => route.provider === provider && route.model === model))
      throw new Error('Unknown model');
    const call = await this.ctx.llm.prepareCall({ provider, model, maxTokens: 1500 }, deadline);
    if (
      !call.inputModalities?.includes('image') ||
      call.config.provider !== provider ||
      call.config.model !== model
    )
      throw new Error('Vision unavailable');
    deadline.throwIfAborted();
    const content = await this.ctx.attachments.admitPromptContent([
      { type: 'text', text: JSON.stringify(local) },
      ...images.map((data) => ({ type: 'image', mediaType: 'image/png', data })),
    ]);
    deadline.throwIfAborted();
    let output = '';
    for await (const chunk of call.stream({
      ...call.config,
      signal: deadline,
      purpose: 'ui-review',
      system: instruction,
      messages: [{ role: 'user', content }],
    })) {
      deadline.throwIfAborted();
      if (chunk.type === 'error') throw new Error('Vision call failed');
      if (chunk.type === 'text-delta') output += chunk.text;
      if (output.length > 12000) throw new Error('Output limit');
    }
    deadline.throwIfAborted();
    return parseFindings(output, local.length);
  }
}

// Share the host's Cordis runtime when registering the linked JS bundle.
// Keep method parameter names intact. The gateway uses them as wire keys.
Object.defineProperty(VisionService.prototype, Symbol.for('cordis.tracker'), {
  value: { associate: serviceKey, property: 'ctx' },
});
Object.defineProperty(VisionService.prototype, '@deepseek-ai/dsh-typert-protocol/remote-methods', {
  value: {
    version: 1,
    methods: ['models', 'inspect'].map((method) => ({ method, invocation: { kind: 'direct' } })),
  },
});
export function apply(ctx) {
  ctx.inject(['llm', 'attachments'], (scope) => {
    scope.provide(serviceKey, new VisionService(scope));
  });
}
