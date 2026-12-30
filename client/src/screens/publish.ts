import {
  claimStateOf,
  hasHeardAnyClaim,
  type EthicsWarning,
  type FrontPage,
  type FrontPageIssue,
  type PlayerEvidence,
  type ScenarioView,
} from '@viral/engine';
import { renderBadge } from '../ui/claims';
import { leadSource, renderMasthead, renderPhoto } from '../ui/newspaper';

export interface PublishView {
  readonly scenario: ScenarioView;
  readonly evidence: PlayerEvidence;
  /** The draft so far; kept when the player leaves the Publish Screen. */
  readonly draft: FrontPage;
  /** Issues from the engine after a rejected publish attempt. */
  readonly issues: readonly FrontPageIssue[];
  /**
   * Ethics warnings from the engine for the submitted draft (F11). When
   * present, the screen shows the confirm step instead of the Publish button.
   */
  readonly warnings?: readonly EthicsWarning[];
  readonly onChange: (draft: FrontPage) => void;
  readonly onPublish: (draft: FrontPage) => void;
  /** Confirm step: publish the draft despite the warnings. */
  readonly onPublishAnyway: (draft: FrontPage) => void;
  /** Confirm step: close it and keep editing. */
  readonly onEdit: () => void;
  readonly onBack: () => void;
}

/**
 * Publish Screen (F8, F11), laid out as the front page being written: the
 * masthead, a choice of headline (shown large as it will print), the story,
 * a caricature of the lead source, and the heard claims in the side column.
 * Ethics warnings appear in a confirm step before publishing.
 */
export function renderPublish(view: PublishView): HTMLElement {
  const { scenario, evidence } = view;
  let draft = view.draft;
  const update = (next: FrontPage) => {
    draft = next;
    errors.replaceChildren(); // the engine's issues were about the old draft
    view.onChange(draft);
    refreshPage();
  };

  const screen = document.createElement('section');
  screen.className = 'screen publish';
  screen.setAttribute('aria-labelledby', 'publish-title');

  const label = document.createElement('p');
  label.className = 'eyebrow';
  label.textContent = 'Publish';

  const title = document.createElement('h1');
  title.id = 'publish-title';
  title.textContent = 'Your front page';

  const form = document.createElement('form');
  form.noValidate = true;

  // Headline: one of the scenario's publish options.
  const headlines = document.createElement('fieldset');
  headlines.className = 'headline-picker';
  const headlinesLegend = document.createElement('legend');
  headlinesLegend.textContent = 'Choose a headline';
  headlines.append(headlinesLegend);
  scenario.publishOptions.forEach((option, index) => {
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'headline';
    input.id = `headline-${index}`;
    input.value = option.headline;
    input.checked = option.headline === draft.headline;
    input.addEventListener('change', () => update({ ...draft, headline: option.headline }));
    headlines.append(labelled(input, option.headline));
  });

  // Story text.
  const storyLabel = document.createElement('label');
  storyLabel.className = 'field story-field';
  storyLabel.textContent = 'Story';
  const story = document.createElement('textarea');
  story.rows = 5;
  story.value = draft.story;
  story.placeholder = 'Write what you found and how you know it.';
  story.addEventListener('input', () => update({ ...draft, story: story.value }));
  storyLabel.append(story);

  // Claims: only heard claims can be ticked (unheard ones are not listed).
  const claims = document.createElement('fieldset');
  claims.className = 'np-claims';
  const claimsLegend = document.createElement('legend');
  claimsLegend.textContent = 'Claims to publish';
  claims.append(claimsLegend);
  for (const claim of scenario.claims) {
    const state = claimStateOf(scenario, evidence, claim.id);
    if (state === 'UNHEARD') continue;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = `claim-${claim.id}`;
    input.checked = draft.claimIds.includes(claim.id);
    const row = labelled(input, claim.text);
    row.append(renderBadge(state));
    claims.append(row);

    // A CONTESTED claim can be published with both sides (5 points) or one-sided (0).
    let bothSides: HTMLInputElement | undefined;
    if (state === 'CONTESTED') {
      bothSides = document.createElement('input');
      bothSides.type = 'checkbox';
      bothSides.id = `both-${claim.id}`;
      bothSides.checked = draft.bothSides?.includes(claim.id) ?? false;
      bothSides.disabled = !input.checked;
      const box = bothSides;
      box.addEventListener('change', () => {
        const others = (draft.bothSides ?? []).filter((id) => id !== claim.id);
        update({ ...draft, bothSides: box.checked ? [...others, claim.id] : others });
      });
      const sub = labelled(box, 'Publish both sides of this claim');
      sub.classList.add('sub-option');
      claims.append(sub);
    }

    input.addEventListener('change', () => {
      const others = draft.claimIds.filter((id) => id !== claim.id);
      let next: FrontPage = { ...draft, claimIds: input.checked ? [...others, claim.id] : others };
      if (bothSides) {
        bothSides.disabled = !input.checked;
        if (!input.checked) {
          bothSides.checked = false;
          next = { ...next, bothSides: (draft.bothSides ?? []).filter((id) => id !== claim.id) };
        }
      }
      update(next);
    });
  }

  const canPublish = hasHeardAnyClaim(scenario, evidence);
  if (!canPublish) {
    const none = document.createElement('p');
    none.className = 'muted';
    none.textContent = 'You have not heard any claims yet. Interview a source first.';
    claims.append(none);
  }

  const errors = document.createElement('ul');
  errors.className = 'errors';
  errors.setAttribute('role', 'alert');
  for (const issue of view.issues) {
    const item = document.createElement('li');
    item.textContent = describeIssue(issue, scenario);
    errors.append(item);
  }

  const actions = document.createElement('div');
  actions.className = 'actions';
  const back = document.createElement('button');
  back.type = 'button';
  back.textContent = 'Back to newsroom';
  back.addEventListener('click', view.onBack);
  const publish = document.createElement('button');
  publish.type = 'submit';
  publish.className = 'primary';
  publish.textContent = 'Publish';
  publish.disabled = !canPublish;
  actions.append(back, publish);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    view.onPublish(draft);
  });

  const warnings = view.warnings ?? [];
  if (warnings.length > 0) {
    // Confirm step: the form stays visible but cannot be changed until the player chooses.
    for (const field of [headlines, claims]) field.disabled = true;
    story.disabled = true;
    actions.replaceChildren(
      renderConfirm(warnings, scenario, view.onEdit, () => view.onPublishAnyway(draft)),
    );
  }

  // The page as it will print: the chosen headline, a byline, and the photo.
  const printed = document.createElement('h2');
  printed.className = 'np-headline';
  printed.setAttribute('aria-live', 'polite');
  const byline = document.createElement('p');
  byline.className = 'np-byline';
  byline.textContent = 'By You, Staff Reporter';
  const photoSlot = document.createElement('div');
  photoSlot.className = 'np-photo-slot';
  function refreshPage(): void {
    printed.textContent = draft.headline || 'Choose a headline above';
    printed.classList.toggle('np-headline-empty', !draft.headline);
    photoSlot.replaceChildren(
      renderPhoto(leadSource(scenario, evidence, draft.claimIds), draft.claimIds.length > 0),
    );
  }
  refreshPage();

  const lead = document.createElement('div');
  lead.className = 'np-lead';
  lead.append(printed, byline, photoSlot, storyLabel);
  const body = document.createElement('div');
  body.className = 'np-body';
  body.append(lead, claims);
  const sheet = document.createElement('div');
  sheet.className = 'newspaper';
  sheet.append(renderMasthead(scenario), headlines, body);

  form.append(sheet, errors, actions);
  screen.append(label, title, form);
  if (warnings.length > 0) {
    queueMicrotask(() => screen.querySelector<HTMLButtonElement>('.confirm .secondary')?.focus());
  }
  return screen;
}

function renderConfirm(
  warnings: readonly EthicsWarning[],
  scenario: ScenarioView,
  onEdit: () => void,
  onPublishAnyway: () => void,
): HTMLElement {
  const panel = document.createElement('div');
  panel.className = 'confirm';
  panel.setAttribute('role', 'alertdialog');
  panel.setAttribute('aria-labelledby', 'confirm-title');
  panel.setAttribute('aria-describedby', 'confirm-list');

  const heading = document.createElement('h2');
  heading.id = 'confirm-title';
  heading.textContent = 'Before you publish';

  const list = document.createElement('ul');
  list.id = 'confirm-list';
  for (const warning of warnings) {
    const item = document.createElement('li');
    item.textContent = describeWarning(warning, scenario);
    list.append(item);
  }

  const buttons = document.createElement('div');
  buttons.className = 'confirm-buttons';
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'secondary';
  edit.textContent = 'Go back and edit';
  edit.addEventListener('click', onEdit);
  const anyway = document.createElement('button');
  anyway.type = 'button';
  anyway.className = 'primary';
  anyway.textContent = 'Publish anyway';
  anyway.addEventListener('click', onPublishAnyway);
  buttons.append(edit, anyway);

  panel.append(heading, list, buttons);
  return panel;
}

function describeWarning(warning: EthicsWarning, scenario: ScenarioView): string {
  const claim = scenario.claims.find((c) => c.id === warning.claimId)?.text ?? warning.claimId;
  const npc = scenario.npcs.find((n) => n.id === warning.npcId)?.name ?? warning.npcId;
  const names = (ids: readonly string[] | undefined) =>
    (ids ?? [])
      .map((id) => scenario.npcs.find((n) => n.id === id)?.name.split(',')[0] ?? id)
      .join(', ');
  const mentioned =
    warning.code !== 'RISKY_DIALOGUE' && warning.mentionedBy
      ? ` ${names(warning.mentionedBy)} only mentioned it, without confirming it, so that does not count as backing.`
      : '';
  switch (warning.code) {
    case 'RISKY_DIALOGUE':
      return `You heard "${claim}" by choosing "${warning.angle}" with ${npc}, an approach marked ${warning.risk} risk. Consider how you got this and whether you can stand behind it.`;
    case 'SINGLE_ANONYMOUS_SOURCE':
      return `"${claim}" relies on one anonymous source (${npc}) and nothing else.${mentioned}`;
    case 'SINGLE_LOW_SOURCE':
      return `"${claim}" rests on a single low-reliability source (${npc}).${mentioned} Publishing it as fact risks a retraction.`;
  }
}

function labelled(input: HTMLInputElement, text: string): HTMLLabelElement {
  const row = document.createElement('label');
  row.className = 'option';
  row.htmlFor = input.id;
  const span = document.createElement('span');
  span.textContent = text;
  row.append(input, span);
  return row;
}

function describeIssue(issue: FrontPageIssue, scenario: ScenarioView): string {
  const claimText = (id: string) => scenario.claims.find((claim) => claim.id === id)?.text ?? id;
  switch (issue.code) {
    case 'NO_CLAIMS':
      return 'Tick at least one claim to publish.';
    case 'UNKNOWN_HEADLINE':
      return 'Choose a headline.';
    case 'UNHEARD_CLAIM':
      return `You have not heard this claim yet: ${claimText(issue.claimId)}`;
    case 'UNKNOWN_CLAIM':
      return `Unknown claim: ${issue.claimId}`;
    case 'DUPLICATE_CLAIM':
      return `This claim is ticked twice: ${claimText(issue.claimId)}`;
    case 'BOTH_SIDES_NOT_PUBLISHED':
      return `Tick the claim before publishing both sides of it: ${claimText(issue.claimId)}`;
    case 'BOTH_SIDES_NOT_CONTESTED':
      return `Only a contested claim can be published with both sides: ${claimText(issue.claimId)}`;
  }
}
