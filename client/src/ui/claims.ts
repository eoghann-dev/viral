import type { ClaimState } from '@viral/engine';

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
