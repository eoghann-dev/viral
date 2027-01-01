import './fonts';
import { loadScenario } from '@viral/engine';
import { Game } from './game';
import { SCENARIO_FILES, TUTORIAL_FILE } from './scenarios';
import { renderLoadError } from './screens/brief';
import { registerServiceWorker } from './pwa';
import { installSound } from './audio/sound';

const appTitle = import.meta.env.VITE_APP_TITLE ?? 'VIRAL';
installSound();

const app = document.querySelector<HTMLElement>('#app');

if (app) {
  try {
    const scenarios = SCENARIO_FILES.map((file) => loadScenario(file));
    new Game(app, scenarios, appTitle, loadScenario(TUTORIAL_FILE)).start();
  } catch (error) {
    console.error(error);
    app.replaceChildren(renderLoadError(error));
  }
}

registerServiceWorker();
