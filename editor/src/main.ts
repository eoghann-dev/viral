import { ENGINE_NAME } from '@viral/engine';

const title = import.meta.env.VITE_APP_TITLE ?? 'VIRAL';
const app = document.querySelector<HTMLElement>('#app');

if (app) {
  const heading = document.createElement('h1');
  heading.textContent = `${title} · Scenario editor`;
  const status = document.createElement('p');
  status.textContent = `Loaded: ${ENGINE_NAME}`;
  app.append(heading, status);
}
