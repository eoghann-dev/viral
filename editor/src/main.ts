import { Editor } from './editor';

const title = import.meta.env.VITE_APP_TITLE ?? 'VIRAL';
const app = document.querySelector<HTMLElement>('#app');

if (app) new Editor(app, title).start();
