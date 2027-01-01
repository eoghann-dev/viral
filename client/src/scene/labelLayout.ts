/**
 * Where the room's name cards go, so none covers another. Each card wants to
 * sit centred over its anchor (a person's head, the desk, the board). Cards
 * nearer the camera keep their spot; a card that would cover one already
 * placed moves the shorter way: sideways, or up, with its pin stretched down
 * to its anchor. Every card stays inside the room. Pure, so it is easy to
 * reason about; the scene measures the cards and applies the result.
 */

export interface LabelRequest {
  /** The anchor, in pixels from the room's top left corner. */
  readonly x: number;
  readonly y: number;
  /** The card's size at rest (not while pointed at). */
  readonly width: number;
  readonly height: number;
}

export interface LabelPlacement {
  /** The card's centre, in pixels from the left. */
  readonly centre: number;
  /** How far above its natural spot the card sits (negative: pushed down). */
  readonly lift: number;
  /** The anchor's offset from the card's centre, for the pin. */
  readonly pinOffset: number;
}

/** The pin between a card and its anchor, in pixels. */
export const PIN = 6;
/** Clear space kept between cards and around the room's edge. */
export const GAP = 3;

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function layoutLabels(
  requests: readonly LabelRequest[],
  room: { readonly width: number; readonly height: number },
): LabelPlacement[] {
  const placements: LabelPlacement[] = requests.map(() => ({ centre: 0, lift: 0, pinOffset: 0 }));
  const placed: Box[] = [];
  // Front first (lower on screen), then left to right, so the order is stable.
  const order = requests
    .map((_, i) => i)
    .sort((a, b) => requests[b]!.y - requests[a]!.y || requests[a]!.x - requests[b]!.x);

  for (const i of order) {
    const { x, y, width, height } = requests[i]!;
    const half = width / 2;
    const minCentre = half + GAP;
    const maxCentre = Math.max(minCentre, room.width - half - GAP);
    const clampCentre = (c: number) => Math.min(Math.max(c, minCentre), maxCentre);
    // The highest a card may go, and its natural lift (pushed down if the top would be cut off).
    const maxLift = y - PIN - height - GAP;
    const boxAt = (c: number, l: number): Box => {
      const bottom = y - PIN - l;
      return { left: c - half, right: c + half, top: bottom - height, bottom };
    };
    const hits = (box: Box) =>
      placed.filter(
        (p) =>
          box.left < p.right + GAP &&
          p.left < box.right + GAP &&
          box.top < p.bottom + GAP &&
          p.top < box.bottom + GAP,
      );

    let centre = clampCentre(x);
    let lift = Math.min(0, maxLift);
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const box = boxAt(centre, lift);
      const blocking = hits(box);
      if (blocking.length === 0) break;
      const left = Math.min(...blocking.map((b) => b.left));
      const right = Math.max(...blocking.map((b) => b.right));
      const top = Math.min(...blocking.map((b) => b.top));
      // The three ways out: left of the blockers, right of them, or above them.
      const options: { centre: number; lift: number; cost: number }[] = [];
      const toLeft = left - GAP - half;
      const toRight = right + GAP + half;
      if (toLeft >= minCentre) options.push({ centre: toLeft, lift, cost: centre - toLeft });
      if (toRight <= maxCentre) options.push({ centre: toRight, lift, cost: toRight - centre });
      const up = lift + (box.bottom - (top - GAP));
      if (up <= maxLift) options.push({ centre, lift: up, cost: up - lift });
      // A sideways move must keep the card over its anchor (the pin stays on it).
      const usable = options.filter((o) => o.lift !== lift || Math.abs(o.centre - x) < half);
      const best = (usable.length > 0 ? usable : options).sort((a, b) => a.cost - b.cost)[0];
      if (!best) break; // Nowhere clear: leave it; the card pointed at is drawn on top.
      centre = best.centre;
      lift = best.lift;
    }
    placed.push(boxAt(centre, lift));
    const pinOffset = Math.max(-half + 4, Math.min(half - 4, x - centre));
    placements[i] = { centre, lift, pinOffset };
  }
  return placements;
}
