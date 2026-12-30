/**
 * Scenario editor (T-011; NFR 4): a web form that imports and exports scenario
 * JSON. The ScenarioLoader validates the draft on every change; its issues are
 * listed beside the form and under each field, and export waits until there
 * are none. Beside them, the claim-state preview (T-012) runs the engine on
 * the current draft.
 */
import type { Scenario, ScenarioIssue } from '@viral/engine';
import { emptyDraft, loadDraft, exportScenario, importScenario, type ScenarioDraft } from './draft';
import { claimLabel, renderForm } from './form';
import { emptySelection } from './preview';
import { renderPreview } from './previewPanel';

export class Editor {
  private draft: ScenarioDraft = emptyDraft();
  /** Unexported changes since the last new, import, or export. */
  private dirty = false;
  private issues: readonly ScenarioIssue[] = [];
  private fields = new Map<string, HTMLElement>();
  /** The hypothetical player's actions for the preview; kept across edits, reset on new or import. */
  private selection = emptySelection();

  private readonly formHost = document.createElement('div');
  private readonly problems = document.createElement('section');
  private readonly preview = document.createElement('div');
  private readonly exportButton = document.createElement('button');
  private readonly notice = document.createElement('div');
  private readonly fileInput = document.createElement('input');

  constructor(
    private readonly root: HTMLElement,
    private readonly appTitle: string,
  ) {}

  start(): void {
    this.root.replaceChildren(this.header(), this.notice, this.body());
    this.notice.className = 'notice';
    window.addEventListener('beforeunload', (event) => {
      if (this.dirty) event.preventDefault();
    });
    this.render();
  }

  private header(): HTMLElement {
    const header = document.createElement('header');
    header.className = 'editor-header';
    const title = document.createElement('h1');
    title.textContent = `${this.appTitle} · Scenario editor`;
    const note = document.createElement('p');
    note.className = 'intro';
    note.textContent = 'Nothing is saved in the browser: export the JSON file to keep your work.';

    const actions = document.createElement('div');
    actions.className = 'toolbar';
    const fresh = button('New scenario', 'secondary', () => this.newScenario());
    this.fileInput.type = 'file';
    this.fileInput.accept = '.json,application/json';
    this.fileInput.hidden = true;
    this.fileInput.addEventListener('change', () => void this.importFile());
    const importButton = button('Import JSON…', 'secondary', () => this.fileInput.click());
    this.exportButton.type = 'button';
    this.exportButton.className = 'primary';
    this.exportButton.textContent = 'Export JSON';
    this.exportButton.addEventListener('click', () => this.exportFile());
    actions.append(fresh, importButton, this.fileInput, this.exportButton);

    const text = document.createElement('div');
    text.append(title, note);
    header.append(text, actions);
    return header;
  }

  private body(): HTMLElement {
    const body = document.createElement('div');
    body.className = 'editor-body';
    this.formHost.className = 'form-host';
    this.problems.className = 'problems';
    this.problems.setAttribute('aria-labelledby', 'problems-title');

    // Suggestions for dialogue-choice risk.
    const risks = document.createElement('datalist');
    risks.id = 'risk-levels';
    for (const risk of ['low', 'medium', 'high']) risks.append(new Option(risk));

    const side = document.createElement('aside');
    side.className = 'side';
    side.append(this.problems, this.preview);
    body.append(this.formHost, side, risks);
    return body;
  }

  // -------------------------------------------------------------------------

  private render(focusPath?: string): void {
    const form = renderForm(this.draft, {
      changed: () => {
        this.dirty = true;
        this.refresh();
      },
      restructured: (path) => {
        this.dirty = true;
        this.render(path);
      },
    });
    this.formHost.replaceChildren(form);
    this.fields = new Map(
      [...form.querySelectorAll<HTMLElement>('[data-path]')].map((el) => [el.dataset['path']!, el]),
    );
    this.refresh();
    if (focusPath !== undefined) this.focusField(focusPath);
  }

  /** Re-validates and updates the field errors, reference labels, problem list, and export button. */
  private refresh(): void {
    const loaded = loadDraft(this.draft);
    this.issues = loaded.ok ? [] : loaded.issues;

    for (const field of this.fields.values()) {
      field.classList.remove('invalid');
      field.querySelector(
        ':scope > .field-error, :scope > .item-head > .field-error',
      )!.textContent = '';
      for (const control of field.querySelectorAll(
        ':scope > input, :scope > select, :scope > textarea',
      )) {
        control.removeAttribute('aria-invalid');
      }
    }
    const messages = new Map<HTMLElement, string[]>();
    for (const issue of this.issues) {
      const field = this.fieldFor(issue.path);
      if (!field) continue;
      const exact = field.dataset['path'] === issue.path;
      const text = exact ? issue.message : `${describePath(issue.path)}: ${issue.message}`;
      messages.set(field, [...(messages.get(field) ?? []), text]);
    }
    for (const [field, lines] of messages) {
      field.classList.add('invalid');
      field.querySelector(
        ':scope > .field-error, :scope > .item-head > .field-error',
      )!.textContent = lines.join(' · ');
      for (const control of field.querySelectorAll(
        ':scope > input, :scope > select, :scope > textarea',
      )) {
        control.setAttribute('aria-invalid', 'true');
      }
    }

    // Ids shown in reference lists follow edits.
    for (const claim of this.draft.claims) {
      for (const label of this.formHost.querySelectorAll<HTMLElement>(
        `[data-claim-label="${claim.key}"]`,
      )) {
        label.textContent = claimLabel(claim);
      }
    }
    for (const source of [...this.draft.npcs, ...this.draft.documents]) {
      for (const option of this.formHost.querySelectorAll<HTMLElement>(
        `[data-source-label="${source.key}"]`,
      )) {
        option.textContent = source.id || '(no id)';
      }
    }

    this.renderProblems();
    this.renderPreviewPanel(loaded.ok ? loaded.scenario : undefined);
    this.exportButton.disabled = this.issues.length > 0;
    this.exportButton.title =
      this.issues.length > 0 ? 'Fix the problems listed beside the form to export.' : '';
  }

  private renderPreviewPanel(scenario: Scenario | undefined): void {
    // Keep focus on the tick being changed across the re-render.
    const focused = (document.activeElement as HTMLElement | null)?.dataset['previewId'];
    this.preview.replaceChildren(
      renderPreview(this.draft, scenario, this.selection, () => this.refresh()),
    );
    if (focused !== undefined) {
      this.preview.querySelector<HTMLElement>(`[data-preview-id="${focused}"]`)?.focus();
    }
  }

  private renderProblems(): void {
    const heading = document.createElement('h2');
    heading.id = 'problems-title';
    const status = document.createElement('p');
    status.className = 'problem-status';
    status.setAttribute('role', 'status');
    const count = this.issues.length;
    if (count === 0) {
      heading.textContent = 'No problems';
      status.textContent = 'The ScenarioLoader accepts this scenario. Ready to export.';
      this.problems.classList.add('clear');
      this.problems.replaceChildren(heading, status);
      return;
    }
    this.problems.classList.remove('clear');
    heading.textContent = `${count} problem${count === 1 ? '' : 's'}`;
    status.textContent = 'Fix these to export. Select one to go to its field.';
    const list = document.createElement('ul');
    for (const issue of this.issues) {
      const item = document.createElement('li');
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'problem';
      const where = document.createElement('strong');
      where.textContent = describePath(issue.path);
      link.append(where, ` ${issue.message}`);
      link.addEventListener('click', () => this.focusField(issue.path));
      item.append(link);
      list.append(item);
    }
    this.problems.replaceChildren(heading, status, list);
  }

  /** The field for a loader path, or the nearest enclosing one (e.g. `…unlocks[2]` → `…unlocks`). */
  private fieldFor(path: string): HTMLElement | undefined {
    let current = path;
    for (;;) {
      const field = this.fields.get(current);
      if (field) return field;
      const parent = current.replace(/(\.[^.[\]]+|\[\d+\])$/, '');
      if (parent === current || parent === '') return undefined;
      current = parent;
    }
  }

  private focusField(path: string): void {
    const field = this.fieldFor(path);
    if (!field) return;
    field.scrollIntoView({ block: 'center' });
    const control =
      field.querySelector<HTMLElement>('input, select, textarea') ??
      field.querySelector<HTMLElement>('button');
    control?.focus({ preventScroll: true });
  }

  // -------------------------------------------------------------------------

  private replaceDraft(draft: ScenarioDraft, message: string): void {
    this.draft = draft;
    this.dirty = false;
    this.selection = emptySelection();
    this.render();
    this.showNotice(message);
    window.scrollTo({ top: 0 });
  }

  private newScenario(): void {
    if (
      this.dirty &&
      !window.confirm('Start a new scenario? Changes you have not exported are lost.')
    ) {
      return;
    }
    this.replaceDraft(emptyDraft(), 'Started a new scenario.');
  }

  private async importFile(): Promise<void> {
    const file = this.fileInput.files?.[0];
    this.fileInput.value = '';
    if (!file) return;
    if (
      this.dirty &&
      !window.confirm(`Import ${file.name}? Changes you have not exported are lost.`)
    ) {
      return;
    }
    const result = importScenario(await file.text());
    if (result.ok) {
      this.replaceDraft(result.draft, `Imported ${file.name}.`);
      return;
    }
    this.showNotice(`${file.name} was not imported: the ScenarioLoader rejects it.`, result.issues);
  }

  private exportFile(): void {
    const result = exportScenario(this.draft);
    if (!result.ok) {
      this.refresh();
      return;
    }
    const url = URL.createObjectURL(new Blob([result.text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = result.filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    this.dirty = false;
    this.showNotice(`Exported ${result.filename}.`);
  }

  private showNotice(message: string, issues: readonly ScenarioIssue[] = []): void {
    this.notice.replaceChildren();
    this.notice.classList.toggle('error', issues.length > 0);
    this.notice.setAttribute('role', issues.length > 0 ? 'alert' : 'status');
    const text = document.createElement('p');
    text.textContent = message;
    this.notice.append(text);
    if (issues.length > 0) {
      const list = document.createElement('ul');
      for (const issue of issues) {
        const item = document.createElement('li');
        item.textContent = `${issue.path}: ${issue.message}`;
        list.append(item);
      }
      this.notice.append(list);
    }
  }
}

/** A loader path in the form's words, e.g. `npcs[0].dialogue[1].angle` → "NPC 1 › choice 2 › angle". */
export function describePath(path: string): string {
  const names: Record<string, string> = {
    npcs: 'NPC',
    dialogue: 'choice',
    documents: 'Document',
    claims: 'Claim',
    evidence: 'evidence',
    publishOptions: 'Publish option',
    unlocks: 'unlocked claim',
    claimIds: 'claim',
  };
  if (path === '(root)') return 'File';
  return path
    .split('.')
    .map((part) => {
      const match = /^(\w+)\[(\d+)\]$/.exec(part);
      if (!match) return part;
      return `${names[match[1]!] ?? match[1]} ${Number(match[2]) + 1}`;
    })
    .join(' › ');
}

function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.textContent = label;
  element.addEventListener('click', onClick);
  return element;
}
