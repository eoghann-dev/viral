import { loadScenario } from '@viral/engine';
import mvp from '@viral/scenarios/mvp.json';
import { renderBrief, renderLoadError } from './screens/brief';

const appTitle = import.meta.env.VITE_APP_TITLE ?? 'VIRAL';
const app = document.querySelector<HTMLElement>('#app');

if (app) {
  try {
    const scenario = loadScenario(mvp);
    document.title = `${scenario.title} · ${appTitle}`;
    app.replaceChildren(renderBrief(scenario));
  } catch (error) {
    console.error(error);
    app.replaceChildren(renderLoadError(error));
  }
}
