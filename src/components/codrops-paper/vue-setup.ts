import type { App } from 'vue';
import { DomGl, GATE, GlFluid, GlMedia, GlSolid, GlText, MATERIALS } from '@lama/domgl';
import { lens } from './materials/lens';
import { seam } from './materials/seam';
import { slide } from './materials/slide';

export default (app: App) => {
  app.provide(MATERIALS, { lens, seam, slide });
  app.provide(GATE, { touch: true });

  app.component('DomGl', DomGl);
  app.component('GlFluid', GlFluid);
  app.component('GlMedia', GlMedia);
  app.component('GlSolid', GlSolid);
  app.component('GlText', GlText);
};
