import {
  canRequestDocument,
  documentRequestCost,
  type Document,
  type DocumentRejection,
  type RoundState,
  type PlayerEvidence,
  type Scenario,
} from '@viral/engine';
import { renderClaimsList } from '../ui/claims';
import { renderClock } from '../ui/clock';

export interface DocumentsView {
  readonly scenario: Scenario;
  readonly round: RoundState;
  readonly evidence: PlayerEvidence;
  /** Why the last request was refused, if it was. */
  readonly rejection?: DocumentRejection;
  readonly onRequest: (documentId: string) => void;
  readonly onRead: (documentId: string) => void;
  readonly onBack: () => void;
}

/** Records desk: every document, its time cost, and a request (or read) button. */
export function renderDocuments(view: DocumentsView): HTMLElement {
  const { scenario, round } = view;
  const cost = documentRequestCost(scenario);

  const screen = document.createElement('section');
  screen.className = 'screen documents';
  screen.setAttribute('aria-labelledby', 'documents-title');

  const label = document.createElement('p');
  label.className = 'eyebrow';
  label.textContent = 'Records desk';

  const title = document.createElement('h1');
  title.id = 'documents-title';
  title.textContent = 'Request a document';

  const note = document.createElement('p');
  note.className = 'muted';
  note.textContent = `Each request takes ${cost} seconds off the deadline.`;

  const list = document.createElement('ul');
  list.className = 'document-list';
  for (const doc of scenario.documents) {
    const requested = round.documents.includes(doc.id);
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = doc.title;
    const button = document.createElement('button');
    button.type = 'button';
    if (requested) {
      button.className = 'secondary';
      button.textContent = 'Read';
      button.addEventListener('click', () => view.onRead(doc.id));
    } else {
      button.className = 'primary';
      button.textContent = `Request (${cost} s)`;
      button.disabled = !canRequestDocument(scenario, round, doc.id);
      button.addEventListener('click', () => view.onRequest(doc.id));
    }
    item.append(name, button);
    list.append(item);
  }

  const error = document.createElement('p');
  error.className = 'errors';
  error.setAttribute('role', 'alert');
  if (view.rejection) error.textContent = describeRejection(view.rejection, cost);
  else if (round.timeRemaining < cost && round.documents.length < scenario.documents.length) {
    error.className = 'muted';
    error.textContent = 'Not enough time left to request another document.';
  }

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'secondary';
  back.textContent = 'Back to interview';
  back.addEventListener('click', view.onBack);

  const main = document.createElement('div');
  main.append(label, title, renderClock(round.timeRemaining), note, list, error, back);
  screen.append(main, renderClaimsList(scenario, view.evidence));
  return screen;
}

export interface DocumentViewerView {
  readonly scenario: Scenario;
  readonly document: Document;
  readonly evidence: PlayerEvidence;
  readonly timeRemaining: number;
  readonly onBack: () => void;
}

/** Document Viewer (F12): the text of a requested document. */
export function renderDocumentViewer(view: DocumentViewerView): HTMLElement {
  const screen = document.createElement('section');
  screen.className = 'screen documents';
  screen.setAttribute('aria-labelledby', 'viewer-title');

  const label = document.createElement('p');
  label.className = 'eyebrow';
  label.textContent = 'Document';

  const title = document.createElement('h1');
  title.id = 'viewer-title';
  title.textContent = view.document.title;

  const text = document.createElement('blockquote');
  text.className = 'document-text';
  text.textContent = view.document.text;

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'secondary';
  back.textContent = 'Back to records desk';
  back.addEventListener('click', view.onBack);

  const main = document.createElement('div');
  main.append(label, title, renderClock(view.timeRemaining), text, back);
  screen.append(main, renderClaimsList(view.scenario, view.evidence));
  return screen;
}

function describeRejection(reason: DocumentRejection, cost: number): string {
  switch (reason) {
    case 'NOT_ENOUGH_TIME':
      return `Not enough time left: a request takes ${cost} seconds.`;
    case 'ALREADY_REQUESTED':
      return 'You already have this document.';
    case 'UNKNOWN_DOCUMENT':
      return 'That document does not exist.';
  }
}
