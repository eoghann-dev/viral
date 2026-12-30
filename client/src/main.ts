import './fonts';
import { loadScenario } from '@viral/engine';
import { Game } from './game';
import { SCENARIO_FILES } from './scenarios';
import { renderLoadError } from './screens/brief';

const appTitle = import.meta.env.VITE_APP_TITLE ?? 'VIRAL';
const app = document.querySelector<HTMLElement>('#app');

if (app) {
  try {
    const scenarios = SCENARIO_FILES.map((file) => loadScenario(file));
    new Game(app, scenarios, appTitle).start();
  } catch (error) {
    console.error(error);
    app.replaceChildren(renderLoadError(error));
  }
}
