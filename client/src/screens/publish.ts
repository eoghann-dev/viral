import {
  claimStateOf,
  hasHeardAnyClaim,
  type FrontPage,
  type FrontPageIssue,
  type PlayerEvidence,
  type Scenario,
} from '@viral/engine';
import { renderBadge } from '../ui/claims';
import { renderClock } from '../ui/clock';

export interface PublishView {
  readonly scenario: Scenario;
  readonly evidence: PlayerEvidence;
  readonly timeRemaining: number;
  /** The draft so far; kept when the player goes back to interviewing. */
  readonly draft: FrontPage;
  /** Issues from the engine after a rejected publish attempt. */
  readonly issues: readonly FrontPageIssue[];
  readonly onChange: (draft: FrontPage) => void;
  readonly onPublish: (draft: FrontPage) => void;
  readonly onBack: () => void;
}

/** Publish Screen (F8): headline from the publish options, a story, and heard claims. */
export function renderPublish(view: PublishView): HTMLElement {
  const { scenario, evidence } = view;
  let draft = view.draft;
  const update = (next: FrontPage) => {
    draft = next;
    errors.replaceChildren(); // the engine's issues were about the old draft
    view.onChange(draft);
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
  const headlinesLegend = document.createElement('legend');
  headlinesLegend.textContent = 'Headline';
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
  storyLabel.className = 'field';
  storyLabel.textContent = 'Story';
  const story = document.createElement('textarea');
  story.rows = 5;
  story.value = draft.story;
  story.placeholder = 'Write what you found and how you know it.';
  story.addEventListener('input', () => update({ ...draft, story: story.value }));
  storyLabel.append(story);

  // Claims: only heard claims can be ticked (unheard ones are not listed).
  const claims = document.createElement('fieldset');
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
  back.textContent = 'Back to interview';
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

  form.append(headlines, storyLabel, claims, errors, actions);
  screen.append(label, title, renderClock(view.timeRemaining), form);
  return screen;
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

function describeIssue(issue: FrontPageIssue, scenario: Scenario): string {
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
