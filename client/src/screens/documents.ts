import {
  canRequestDocument,
  isDocumentAvailable,
  documentRequestCost,
  type Document,
  type DocumentRejection,
  type RoundState,
  type ScenarioView,
} from '@viral/engine';

export interface DocumentsView {
  readonly scenario: ScenarioView;
  readonly round: RoundState;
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
  // Hidden documents stay off the desk until a dialogue choice reveals them (T-021).
  const available = scenario.documents.filter((doc) =>
    isDocumentAvailable(scenario, round.interview, doc.id),
  );
  for (const doc of available) {
    const requested = round.documents.includes(doc.id);
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = doc.title;
    const button = document.createElement('button');
    button.type = 'button';
    if (requested) {
      item.classList.add('on-file');
      const stamp = document.createElement('span');
      stamp.className = 'stamp stamp-good';
      stamp.textContent = 'On file';
      name.append(' ', stamp);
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
  else if (round.timeRemaining < cost && round.documents.length < available.length) {
    error.className = 'muted';
    error.textContent = 'Not enough time left to request another document.';
  }

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'secondary';
  back.textContent = 'Back to newsroom';
  back.addEventListener('click', view.onBack);

  screen.append(label, title, note, list, error, back);
  return screen;
}

export interface DocumentViewerView {
  readonly scenario: ScenarioView;
  readonly document: Document;
  /** Where the back button returns to, e.g. "records desk". */
  readonly backLabel: string;
  readonly onBack: () => void;
}

/** Document Viewer (F12): the text of a requested document. */
export function renderDocumentViewer(view: DocumentViewerView): HTMLElement {
  const screen = document.createElement('section');
  screen.className = 'screen documents viewer';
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
  const copy = document.createElement('span');
  copy.className = 'stamp stamp-bad document-copy';
  copy.setAttribute('aria-hidden', 'true');
  copy.textContent = 'Copy';
  text.append(copy);

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'secondary';
  back.textContent = `Back to ${view.backLabel}`;
  back.addEventListener('click', view.onBack);

  screen.append(label, title, text, back);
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
    case 'NOT_REVEALED':
      return 'Nobody has told you about that document yet.';
  }
}
