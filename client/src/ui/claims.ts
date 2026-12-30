import { claimStateOf, type ClaimState, type PlayerEvidence, type Scenario } from '@viral/engine';

/** F13 wording and colour per state (research/tables/tbl03_claim_state_vocabulary.md). */
const BADGES: Record<Exclude<ClaimState, 'UNHEARD'>, string> = {
  HEARD_SINGLE_SOURCE: 'Unverified',
  CORROBORATED: 'Corroborated',
  DOCUMENTED: 'Documented',
  CONTESTED: 'Contested',
};

/** A claim-state badge with the F13 label and colour; empty text for UNHEARD. */
export function renderBadge(state: ClaimState): HTMLElement {
  const badge = document.createElement('span');
  badge.className = `badge badge-${state.toLowerCase()}`;
  badge.textContent = state === 'UNHEARD' ? 'Unheard' : BADGES[state];
  return badge;
}

/** The claims the player has heard, each with its state badge. Unheard claims are hidden. */
export function renderClaimsList(scenario: Scenario, state: PlayerEvidence): HTMLElement {
  const panel = document.createElement('aside');
  panel.className = 'claims';
  panel.setAttribute('aria-labelledby', 'claims-title');

  const heading = document.createElement('h2');
  heading.id = 'claims-title';
  heading.textContent = 'Claims';
  panel.append(heading);

  const list = document.createElement('ul');
  for (const claim of scenario.claims) {
    const claimState = claimStateOf(scenario, state, claim.id);
    if (claimState === 'UNHEARD') continue;

    const item = document.createElement('li');
    item.className = 'claim';
    const badge = renderBadge(claimState);
    const text = document.createElement('span');
    text.textContent = claim.text;
    item.append(badge, text);
    list.append(item);
  }

  if (list.childElementCount === 0) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No claims yet. Interview a source to hear one.';
    panel.append(empty);
  } else {
    panel.append(list);
  }
  return panel;
}
