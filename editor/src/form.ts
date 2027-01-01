/**
 * The scenario form (T-011). Every input writes straight into the draft and
 * carries `data-path`, the ScenarioLoader path of the field it edits (e.g.
 * `npcs[0].dialogue[1].angle`), so loader issues can be shown beside it.
 */
import {
  BACKDROPS,
  EXPRESSIONS,
  RELIABILITIES,
  STANCES,
  REACTION_OUTCOMES,
  TRUTH_STATUSES,
  type Stance,
} from '@viral/engine';
import {
  newChoice,
  newClaim,
  newDocument,
  newEvidence,
  newNpc,
  newOption,
  newReaction,
  newRumour,
  removeChoice,
  removeClaim,
  removeSource,
  toggleKey,
  type DraftChoice,
  type DraftClaim,
  type ScenarioDraft,
} from './draft';

/** Backdrop picker (T-032): not set (the newsroom), or one of the locations. */
const BACKDROP_CHOICES: readonly (readonly [string, string])[] = [
  ['', 'Not set (newsroom)'],
  ...BACKDROPS.map((b): readonly [string, string] => [b, b[0]!.toUpperCase() + b.slice(1)]),
];

/** Expression picker (T-031): not set (shown as neutral), or one of the four. */
const EXPRESSION_CHOICES: readonly (readonly [string, string])[] = [
  ['', 'Not set (neutral)'],
  ...EXPRESSIONS.map((e): readonly [string, string] => [e, e[0]!.toUpperCase() + e.slice(1)]),
];

export interface FormHandlers {
  /** A value changed; re-validate. */
  readonly changed: () => void;
  /** Items were added or removed; re-render, then focus the field at `focusPath` if given. */
  readonly restructured: (focusPath?: string) => void;
}

const TRUTH_LABEL: Record<string, string> = {
  TRUE: 'True',
  FALSE: 'False',
  CONTESTED: 'Contested (genuinely disputed)',
};
const STANCE_LABEL: Record<Stance, string> = {
  support: 'Supports',
  contradict: 'Contradicts',
  neutral: 'Neutral',
};

let fieldCount = 0;
function fieldId(): string {
  fieldCount += 1;
  return `field-${fieldCount}`;
}

export function renderForm(draft: ScenarioDraft, on: FormHandlers): HTMLFormElement {
  const form = document.createElement('form');
  form.className = 'scenario-form';
  form.noValidate = true;
  form.addEventListener('submit', (event) => event.preventDefault());

  form.append(
    scenarioSection(draft, on),
    npcSection(draft, on),
    documentSection(draft, on),
    claimSection(draft, on),
    optionSection(draft, on),
    rumourSection(draft, on),
  );
  return form;
}

// ---------------------------------------------------------------------------
// Sections

function scenarioSection(draft: ScenarioDraft, on: FormHandlers): HTMLElement {
  const section = sectionElement('Scenario', 'The brief and the round settings.');
  section.append(
    grid(
      textField('Scenario id', 'id', draft, 'id', on, {
        hint: 'Used in logs and as the file name.',
      }),
      textField('Title', 'title', draft, 'title', on),
    ),
    textField('Brief', 'brief', draft, 'brief', on, { multiline: true }),
    textField('Tip', 'tip', draft, 'tip', on, { hint: 'The lead that opens the round.' }),
    grid(
      textField('Deadline (seconds)', 'deadlineSeconds', draft, 'deadlineSeconds', on, {
        numeric: true,
      }),
      textField('Interview budget (questions)', 'interviewBudget', draft, 'interviewBudget', on, {
        numeric: true,
      }),
      textField(
        'Document request cost (seconds)',
        'documentRequestSeconds',
        draft,
        'documentRequestSeconds',
        on,
        { numeric: true, hint: 'Optional; 45 if left empty.' },
      ),
      textField('Accuracy threshold (0–1)', 'accuracyThreshold', draft, 'accuracyThreshold', on, {
        numeric: true,
        hint: 'Optional; 0.8 if left empty. Accuracy must exceed it for the speed bonus.',
      }),
    ),
  );
  return section;
}

function npcSection(draft: ScenarioDraft, on: FormHandlers): HTMLElement {
  const section = sectionElement('NPCs', 'Sources the player can interview.', 'npcs');
  draft.npcs.forEach((npc, i) => {
    const path = `npcs[${i}]`;
    const card = itemCard(`NPC ${i + 1}`, path, `Remove NPC ${i + 1}`, () => {
      if (!confirmRemove(npc.name || npc.id)) return;
      removeSource(draft, npc.key);
      on.restructured();
    });
    card.append(
      grid(
        textField('Id', `${path}.id`, npc, 'id', on),
        textField('Name', `${path}.name`, npc, 'name', on),
        selectField(
          'Reliability',
          `${path}.reliability`,
          RELIABILITIES.map((r) => [r, r]),
          npc,
          'reliability',
          on,
        ),
        textField('Questions allowed', `${path}.interviewSlots`, npc, 'interviewSlots', on, {
          numeric: true,
        }),
        selectField('Interviewed in', `${path}.backdrop`, BACKDROP_CHOICES, npc, 'backdrop', on),
      ),
      checkField(
        'Exclusive in 1v1 (the first player to claim them keeps them)',
        `${path}.exclusive`,
        () => npc.exclusive === true,
        (value) => (npc.exclusive = value),
        on,
      ),
      checkField(
        'Anonymous (speaks only on condition of anonymity)',
        `${path}.anonymous`,
        () => npc.anonymous === true,
        (value) => (npc.anonymous = value),
        on,
      ),
      hiddenField(
        'NPC',
        `${path}.hidden`,
        () => npc.hidden,
        (v) => (npc.hidden = v),
        on,
      ),
    );

    const dialogue = group('Dialogue choices', `${path}.dialogue`);
    npc.dialogue.forEach((choice, j) => {
      const choicePath = `${path}.dialogue[${j}]`;
      const box = itemCard(`Choice ${j + 1}`, choicePath, `Remove choice ${j + 1}`, () => {
        removeChoice(draft, npc.key, choice.key);
        on.restructured();
      });
      box.classList.add('nested');
      box.append(
        textField('Angle (what the player asks)', `${choicePath}.angle`, choice, 'angle', on),
        textField('Reply', `${choicePath}.reply`, choice, 'reply', on, { multiline: true }),
        grid(
          textField('Trust change', `${choicePath}.trustDelta`, choice, 'trustDelta', on, {
            numeric: true,
          }),
          textField('Risk', `${choicePath}.risk`, choice, 'risk', on, {
            list: 'risk-levels',
            hint: 'Anything but "low" raises an ethics warning.',
          }),
          selectField(
            'Expression for the reply',
            `${choicePath}.expression`,
            EXPRESSION_CHOICES,
            choice,
            'expression',
            on,
          ),
        ),
        claimChecklist(
          'Unlocks claims',
          `${choicePath}.unlocks`,
          draft,
          () => choice.unlocks,
          (keys) => (choice.unlocks = keys),
          on,
        ),
        hiddenField(
          'question',
          `${choicePath}.hidden`,
          () => choice.hidden,
          (v) => (choice.hidden = v),
          on,
        ),
        revealChecklist(`${choicePath}.reveals`, draft, choice, on),
      );
      dialogue.append(box);
    });
    dialogue.append(
      addButton('Add dialogue choice', () => {
        npc.dialogue.push(newChoice());
        on.restructured(`${path}.dialogue[${npc.dialogue.length - 1}].angle`);
      }),
    );
    card.append(dialogue);
    section.append(card);
  });
  section.append(
    addButton('Add NPC', () => {
      draft.npcs.push(newNpc(draft));
      on.restructured(`npcs[${draft.npcs.length - 1}].name`);
    }),
  );
  return section;
}

function documentSection(draft: ScenarioDraft, on: FormHandlers): HTMLElement {
  const section = sectionElement('Documents', 'Records the player can request.', 'documents');
  draft.documents.forEach((doc, i) => {
    const path = `documents[${i}]`;
    const card = itemCard(`Document ${i + 1}`, path, `Remove document ${i + 1}`, () => {
      if (!confirmRemove(doc.title || doc.id)) return;
      removeSource(draft, doc.key);
      on.restructured();
    });
    card.append(
      grid(
        textField('Id', `${path}.id`, doc, 'id', on),
        textField('Title', `${path}.title`, doc, 'title', on, {
          hint: 'Shown on the records desk before it is requested.',
        }),
        selectField(
          'Strength',
          `${path}.strength`,
          [
            ['1', '1 (weak)'],
            ['2', '2'],
            ['3', '3 (establishes Documented)'],
          ],
          doc,
          'strength',
          on,
        ),
      ),
      textField('Text', `${path}.text`, doc, 'text', on, { multiline: true }),
      hiddenField(
        'document',
        `${path}.hidden`,
        () => doc.hidden,
        (v) => (doc.hidden = v),
        on,
      ),
    );

    const stances = group('Stance on each claim', `${path}.stanceMap`);
    if (draft.claims.length === 0)
      stances.append(emptyNote('No claims yet. Add them under Claims.'));
    for (const claim of draft.claims) {
      const id = fieldId();
      const row = document.createElement('div');
      row.className = 'field stance-row';
      const label = document.createElement('label');
      label.htmlFor = id;
      label.dataset['claimLabel'] = claim.key;
      label.textContent = claimLabel(claim);
      const select = document.createElement('select');
      select.id = id;
      for (const [value, text] of [
        ['', 'Not mentioned'],
        ...STANCES.map((s) => [s, STANCE_LABEL[s]]),
      ] as [string, string][]) {
        select.append(new Option(text, value, false, (doc.stances[claim.key] ?? '') === value));
      }
      select.addEventListener('change', () => {
        if (select.value === '') delete doc.stances[claim.key];
        else doc.stances[claim.key] = select.value as Stance;
        on.changed();
      });
      row.append(label, select);
      stances.append(row);
    }
    card.append(stances);
    section.append(card);
  });
  section.append(
    addButton('Add document', () => {
      draft.documents.push(newDocument(draft));
      on.restructured(`documents[${draft.documents.length - 1}].title`);
    }),
  );
  return section;
}

function claimSection(draft: ScenarioDraft, on: FormHandlers): HTMLElement {
  const section = sectionElement(
    'Claims',
    'What the player can learn, verify, and publish. Ground truth is used only for scoring.',
    'claims',
  );
  draft.claims.forEach((claim, i) => {
    const path = `claims[${i}]`;
    const card = itemCard(`Claim ${i + 1}`, path, `Remove claim ${i + 1}`, () => {
      if (!confirmRemove(claim.id)) return;
      removeClaim(draft, claim.key);
      on.restructured();
    });
    card.append(
      grid(
        textField('Id', `${path}.id`, claim, 'id', on),
        selectField(
          'Ground truth',
          `${path}.truthStatus`,
          TRUTH_STATUSES.map((t) => [t, TRUTH_LABEL[t] ?? t]),
          claim,
          'truthStatus',
          on,
        ),
      ),
      textField('Text', `${path}.text`, claim, 'text', on, { multiline: true }),
      checkField(
        'Needs verification before it earns verification points',
        `${path}.verificationRequired`,
        () => claim.verificationRequired,
        (value) => (claim.verificationRequired = value),
        on,
      ),
    );

    const evidence = group('Evidence', `${path}.evidence`);
    claim.evidence.forEach((item, j) => {
      const itemPath = `${path}.evidence[${j}]`;
      const row = document.createElement('div');
      row.className = 'evidence-row';
      row.dataset['path'] = itemPath;
      const sources: [string, string, string][] = [
        ...draft.npcs.map((npc): [string, string, string] => ['NPCs', npc.key, npc.id]),
        ...draft.documents.map((doc): [string, string, string] => ['Documents', doc.key, doc.id]),
      ];
      row.append(
        sourceSelect(
          `${itemPath}.sourceId`,
          sources,
          () => item.sourceKey,
          (key) => (item.sourceKey = key),
          on,
        ),
        selectField(
          'Stance',
          `${itemPath}.stance`,
          STANCES.map((s) => [s, STANCE_LABEL[s]]),
          item,
          'stance',
          on,
        ),
        textField('Strength', `${itemPath}.strength`, item, 'strength', on, { numeric: true }),
        removeButton(`Remove evidence ${j + 1}`, () => {
          claim.evidence.splice(j, 1);
          on.restructured();
        }),
        errorLine(),
      );
      evidence.append(row);
    });
    evidence.append(
      addButton('Add evidence', () => {
        claim.evidence.push(newEvidence());
        on.restructured(`${path}.evidence[${claim.evidence.length - 1}].sourceId`);
      }),
    );
    card.append(evidence, reactionGroup(claim, path, on));
    section.append(card);
  });
  section.append(
    addButton('Add claim', () => {
      draft.claims.push(newClaim(draft));
      on.restructured(`claims[${draft.claims.length - 1}].text`);
    }),
  );
  return section;
}

function optionSection(draft: ScenarioDraft, on: FormHandlers): HTMLElement {
  const section = sectionElement(
    'Publish options',
    'Headlines the player can choose, each with the claims it needs.',
    'publishOptions',
  );
  draft.publishOptions.forEach((option, i) => {
    const path = `publishOptions[${i}]`;
    const card = itemCard(`Publish option ${i + 1}`, path, `Remove publish option ${i + 1}`, () => {
      draft.publishOptions.splice(i, 1);
      on.restructured();
    });
    card.append(
      textField('Headline', `${path}.headline`, option, 'headline', on),
      claimChecklist(
        'Claims this headline needs',
        `${path}.claimIds`,
        draft,
        () => option.claimKeys,
        (keys) => (option.claimKeys = keys),
        on,
      ),
    );
    section.append(card);
  });
  section.append(
    addButton('Add publish option', () => {
      draft.publishOptions.push(newOption());
      on.restructured(`publishOptions[${draft.publishOptions.length - 1}].headline`);
    }),
  );
  return section;
}

/** Reader reactions written for a claim (T-036): lines by outcome. */
function reactionGroup(claim: DraftClaim, path: string, on: FormHandlers): HTMLElement {
  const box = group('Reader reactions (optional)', `${path}.reactions`);
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent =
    'Posts the feed shows after publishing, by what became of this claim. Outcomes without a line use generic ones.';
  box.append(hint);
  claim.reactions.forEach((line, j) => {
    const linePath = `${path}.reactions[${j}]`;
    const card = itemCard(`Reaction ${j + 1}`, linePath, `Remove reaction ${j + 1}`, () => {
      claim.reactions.splice(j, 1);
      on.restructured();
    });
    card.append(
      grid(
        selectField(
          'When',
          `${linePath}.outcome`,
          REACTION_OUTCOMES.map((o) => [o, OUTCOME_LABEL[o]]),
          line,
          'outcome',
          on,
        ),
        textField('Posted by (optional)', `${linePath}.author`, line, 'author', on),
      ),
      textField('Post', `${linePath}.text`, line, 'text', on, {
        multiline: true,
        hint: 'At most 200 characters.',
      }),
    );
    box.append(card);
  });
  box.append(
    addButton('Add reaction', () => {
      claim.reactions.push(newReaction());
      on.restructured(`${path}.reactions[${claim.reactions.length - 1}].text`);
    }),
  );
  return box;
}

/** Each reaction outcome in words (T-036). */
const OUTCOME_LABEL: Readonly<Record<(typeof REACTION_OUTCOMES)[number], string>> = {
  PUBLISHED_TRUE: 'Published, and it was the truth',
  PUBLISHED_FALSE: 'Published one side of a contested claim, no retraction',
  RETRACTED: 'Published and retracted',
  BOTH_SIDES: 'Published with both sides',
  LEFT_OUT: 'Left off the page',
};

function rumourSection(draft: ScenarioDraft, on: FormHandlers): HTMLElement {
  const section = sectionElement(
    'Rumour feed',
    'Posts on the phone in the newsroom during the round, each at a time into the round. Flavour only: they never change the score.',
    'rumours',
  );
  draft.rumours.forEach((post, i) => {
    const path = `rumours[${i}]`;
    const card = itemCard(`Post ${i + 1}`, path, `Remove post ${i + 1}`, () => {
      draft.rumours.splice(i, 1);
      on.restructured();
    });
    card.append(
      grid(
        textField('Seconds into the round', `${path}.at`, post, 'at', on, { numeric: true }),
        textField('Posted by (optional)', `${path}.author`, post, 'author', on, {
          hint: 'A page or a handle, such as @sangabriel.updates.',
        }),
      ),
      textField('Post', `${path}.text`, post, 'text', on, {
        multiline: true,
        hint: 'At most 200 characters.',
      }),
    );
    section.append(card);
  });
  section.append(
    addButton('Add post', () => {
      draft.rumours.push(newRumour(draft));
      on.restructured(`rumours[${draft.rumours.length - 1}].text`);
    }),
  );
  return section;
}

// ---------------------------------------------------------------------------
// Building blocks

/** The label of a claim in reference lists: its id and the start of its text. */
export function claimLabel(claim: DraftClaim): string {
  const id = claim.id.trim() === '' ? '(no id)' : claim.id;
  const text = claim.text.trim();
  if (text === '') return id;
  return `${id}: ${text.length > 60 ? `${text.slice(0, 57)}…` : text}`;
}

function sectionElement(title: string, intro: string, path?: string): HTMLElement {
  const section = document.createElement('section');
  section.className = 'form-section';
  if (path !== undefined) section.dataset['path'] = path;
  const heading = document.createElement('h2');
  heading.textContent = title;
  const text = document.createElement('p');
  text.className = 'intro';
  text.textContent = intro;
  section.append(heading, text, errorLine());
  return section;
}

function itemCard(
  title: string,
  path: string,
  removeLabel: string,
  onRemove: () => void,
): HTMLFieldSetElement {
  const card = document.createElement('fieldset');
  card.className = 'item';
  card.dataset['path'] = path;
  const legend = document.createElement('legend');
  legend.textContent = title;
  const head = document.createElement('div');
  head.className = 'item-head';
  head.append(removeButton(removeLabel, onRemove), errorLine());
  card.append(legend, head);
  return card;
}

function group(title: string, path: string): HTMLElement {
  const box = document.createElement('div');
  box.className = 'group field';
  box.dataset['path'] = path;
  box.setAttribute('role', 'group');
  const heading = document.createElement('h3');
  heading.id = fieldId();
  heading.textContent = title;
  box.setAttribute('aria-labelledby', heading.id);
  box.append(heading, errorLine());
  return box;
}

function grid(...children: HTMLElement[]): HTMLElement {
  const box = document.createElement('div');
  box.className = 'grid';
  box.append(...children);
  return box;
}

function errorLine(): HTMLElement {
  const line = document.createElement('p');
  line.className = 'field-error';
  line.id = fieldId();
  return line;
}

function fieldWrapper(
  label: string,
  path: string,
  control: HTMLElement,
  hint?: string,
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'field';
  wrapper.dataset['path'] = path;
  const id = fieldId();
  control.id = id;
  const labelElement = document.createElement('label');
  labelElement.htmlFor = id;
  labelElement.textContent = label;
  wrapper.append(labelElement, control);
  const described: string[] = [];
  if (hint !== undefined) {
    const hintElement = document.createElement('p');
    hintElement.className = 'hint';
    hintElement.id = fieldId();
    hintElement.textContent = hint;
    wrapper.append(hintElement);
    described.push(hintElement.id);
  }
  const error = errorLine();
  wrapper.append(error);
  described.push(error.id);
  control.setAttribute('aria-describedby', described.join(' '));
  return wrapper;
}

function textField<T extends object, K extends keyof T & string>(
  label: string,
  path: string,
  target: T,
  key: K,
  on: FormHandlers,
  options: { multiline?: boolean; numeric?: boolean; hint?: string; list?: string } = {},
): HTMLElement {
  const control = options.multiline
    ? document.createElement('textarea')
    : document.createElement('input');
  if (control instanceof HTMLInputElement) {
    control.type = 'text';
    if (options.numeric) control.inputMode = 'decimal';
    if (options.list !== undefined) control.setAttribute('list', options.list);
  } else {
    control.rows = 3;
  }
  control.value = target[key] as string;
  control.addEventListener('input', () => {
    (target as Record<string, unknown>)[key] = control.value;
    on.changed();
  });
  return fieldWrapper(label, path, control, options.hint);
}

function selectField<T extends object, K extends keyof T & string>(
  label: string,
  path: string,
  choices: readonly (readonly [string, string])[],
  target: T,
  key: K,
  on: FormHandlers,
): HTMLElement {
  const select = document.createElement('select');
  for (const [value, text] of choices) {
    select.append(new Option(text, value, false, target[key] === value));
  }
  select.addEventListener('change', () => {
    (target as Record<string, unknown>)[key] = select.value;
    on.changed();
  });
  return fieldWrapper(label, path, select);
}

function checkField(
  label: string,
  path: string,
  get: () => boolean,
  set: (value: boolean) => void,
  on: FormHandlers,
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'field check';
  wrapper.dataset['path'] = path;
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = fieldId();
  input.checked = get();
  input.addEventListener('change', () => {
    set(input.checked);
    on.changed();
  });
  const labelElement = document.createElement('label');
  labelElement.htmlFor = input.id;
  labelElement.textContent = label;
  const error = errorLine();
  input.setAttribute('aria-describedby', error.id);
  wrapper.append(input, labelElement, error);
  return wrapper;
}

/**
 * "Starts hidden" (T-021). Re-renders on change, since the reveal lists only
 * offer hidden items. Unticking writes "not set", not `false`.
 */
function hiddenField(
  what: string,
  path: string,
  get: () => boolean | undefined,
  set: (value: boolean | undefined) => void,
  on: FormHandlers,
): HTMLElement {
  return checkField(
    `Starts hidden (another dialogue choice must reveal this ${what})`,
    path,
    () => get() === true,
    (value) => set(value ? true : undefined),
    { changed: () => on.restructured(), restructured: on.restructured },
  );
}

/** What a dialogue choice reveals (T-021): any hidden NPC, document, or other question. */
function revealChecklist(
  path: string,
  draft: ScenarioDraft,
  choice: DraftChoice,
  on: FormHandlers,
): HTMLElement {
  const box = group('Reveals when asked', path);
  const items: [key: string, label: string][] = [
    ...draft.npcs
      .filter((npc) => npc.hidden === true || choice.reveals.includes(npc.key))
      .map((npc): [string, string] => [npc.key, `NPC: ${npc.name || npc.id}`]),
    ...draft.documents
      .filter((doc) => doc.hidden === true || choice.reveals.includes(doc.key))
      .map((doc): [string, string] => [doc.key, `Document: ${doc.title || doc.id}`]),
    ...draft.npcs.flatMap((npc) =>
      npc.dialogue
        .filter(
          (c) => c.key !== choice.key && (c.hidden === true || choice.reveals.includes(c.key)),
        )
        .map((c): [string, string] => [
          c.key,
          `Question for ${npc.name || npc.id}: ${c.angle || '(no angle yet)'}`,
        ]),
    ),
  ];
  if (items.length === 0) {
    box.append(
      emptyNote(
        'Nothing is hidden yet. Tick "Starts hidden" on an NPC, a document, or a question.',
      ),
    );
  }
  for (const [key, text] of items) {
    const row = document.createElement('div');
    row.className = 'check';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = fieldId();
    input.checked = choice.reveals.includes(key);
    input.addEventListener('change', () => {
      choice.reveals = toggleKey(choice.reveals, key, input.checked);
      on.changed();
    });
    const label = document.createElement('label');
    label.htmlFor = input.id;
    label.textContent = text;
    row.append(input, label);
    box.append(row);
  }
  return box;
}

function claimChecklist(
  title: string,
  path: string,
  draft: ScenarioDraft,
  get: () => string[],
  set: (keys: string[]) => void,
  on: FormHandlers,
): HTMLElement {
  const box = group(title, path);
  if (draft.claims.length === 0) box.append(emptyNote('No claims yet. Add them under Claims.'));
  for (const claim of draft.claims) {
    const row = document.createElement('div');
    row.className = 'check';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = fieldId();
    input.checked = get().includes(claim.key);
    input.addEventListener('change', () => {
      set(toggleKey(get(), claim.key, input.checked));
      on.changed();
    });
    const label = document.createElement('label');
    label.htmlFor = input.id;
    label.dataset['claimLabel'] = claim.key;
    label.textContent = claimLabel(claim);
    row.append(input, label);
    box.append(row);
  }
  return box;
}

function sourceSelect(
  path: string,
  sources: readonly (readonly [group: string, key: string, id: string])[],
  get: () => string,
  set: (key: string) => void,
  on: FormHandlers,
): HTMLElement {
  const select = document.createElement('select');
  select.append(new Option('Choose a source…', '', false, get() === ''));
  for (const groupName of ['NPCs', 'Documents']) {
    const members = sources.filter(([g]) => g === groupName);
    if (members.length === 0) continue;
    const optgroup = document.createElement('optgroup');
    optgroup.label = groupName;
    for (const [, key, id] of members) {
      const option = new Option(id || '(no id)', key, false, get() === key);
      option.dataset['sourceLabel'] = key;
      optgroup.append(option);
    }
    select.append(optgroup);
  }
  select.addEventListener('change', () => {
    set(select.value);
    on.changed();
  });
  return fieldWrapper('Source', path, select);
}

function addButton(label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'add';
  button.textContent = `+ ${label}`;
  button.addEventListener('click', onClick);
  return button;
}

function removeButton(label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'remove';
  button.textContent = 'Remove';
  button.setAttribute('aria-label', label);
  button.addEventListener('click', onClick);
  return button;
}

function emptyNote(text: string): HTMLElement {
  const note = document.createElement('p');
  note.className = 'empty';
  note.textContent = text;
  return note;
}

function confirmRemove(name: string): boolean {
  return window.confirm(
    `Remove "${name.trim() || 'this item'}"? References to it are removed too.`,
  );
}
