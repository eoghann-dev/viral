/**
 * The reporter's career (T-039), saved on this device in localStorage, so it
 * works offline. The engine decides badges and rank; this only keeps them.
 */
import { careerFrom, NEW_CAREER, type Career } from '@viral/engine';

const KEY = 'viral.career';

export function loadCareer(): Career {
  try {
    const raw = localStorage.getItem(KEY);
    return raw === null ? NEW_CAREER : careerFrom(JSON.parse(raw));
  } catch {
    // Unreadable or private browsing: start fresh rather than break the menu.
    return NEW_CAREER;
  }
}

export function saveCareer(career: Career): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(career));
  } catch {
    // Private browsing: the career lasts for this visit only.
  }
}

export function resetCareer(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing saved to remove.
  }
}
