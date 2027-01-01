import type { ClaimState } from '@viral/engine';
import { sound } from '../audio/sound';

/** F13 wording and colour per state (research/tables/tbl03_claim_state_vocabulary.md). */
const BADGES: Record<Exclude<ClaimState, 'UNHEARD'>, string> = {
  HEARD_SINGLE_SOURCE: 'Unverified',
  CORROBORATED: 'Corroborated',
  DOCUMENTED: 'Documented',
  CONTESTED: 'Contested',
};

/**
 * The state each claim last showed in each place ("hud:claimId"). Round
 * screens are redrawn after every action, so without this every redraw would
 * stamp again; with it, a stamp lands only when a claim is first heard or
 * changes state, once in each place that shows it.
 */
const shown = new Map<string, ClaimState>();

/** A new round: forget what was shown, so claims heard again stamp again. */
export function resetStamps(): void {
  shown.clear();
}

/**
 * A claim-state badge (a rubber stamp) with the F13 label and colour; empty
 * text for UNHEARD. Given where it shows and which claim it is, it lands with
 * a stamp when the claim's state is new there.
 */
export function renderBadge(
  state: ClaimState,
  at?: { readonly place: string; readonly claimId: string },
): HTMLElement {
  const badge = document.createElement('span');
  badge.className = `badge badge-${state.toLowerCase()}`;
  badge.textContent = state === 'UNHEARD' ? 'Unheard' : BADGES[state];
  if (at) {
    const key = `${at.place}:${at.claimId}`;
    if (shown.get(key) !== state) {
      badge.classList.add('badge-stamp');
      sound.play('stamp'); // one thud per redraw, timed to the stamp landing (T-026)
    }
    shown.set(key, state);
  }
  return badge;
}
