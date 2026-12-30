import { loadScenario } from '@viral/engine';
import mvp from '@viral/scenarios/mvp.json';
import { Game } from './game';
import { renderLoadError } from './screens/brief';

const appTitle = import.meta.env.VITE_APP_TITLE ?? 'VIRAL';
const app = document.querySelector<HTMLElement>('#app');

if (app) {
  try {
    const scenario = loadScenario(mvp);
    document.title = `${scenario.title} · ${appTitle}`;
    new Game(app, scenario, appTitle).start();
  } catch (error) {
    console.error(error);
    app.replaceChildren(renderLoadError(error));
  }
}
