/**
 * The rumour feed (T-035): a phone in the newsroom showing the scenario's
 * posts as their times come, and how many times the tip has been shared.
 * Flavour only; nothing here is scored. The clock updates it in place each
 * second (like the clocks), so the 3D room is never redrawn for it.
 */
import { postsBy, shareCount, type Rumour, type ScenarioView } from '@viral/engine';

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

/** 40 → "40", 1234 → "1.2K", 20000 → "20K". */
export function formatShares(shares: number): string {
  return compact.format(shares);
}

/** The phone, drawn for `elapsed` seconds into the round. */
export function renderFeed(scenario: ScenarioView, elapsed: number): HTMLElement {
  const phone = document.createElement('aside');
  phone.className = 'rumour-phone';
  phone.dataset['feed'] = '';
  phone.setAttribute('aria-labelledby', 'feed-title');

  const head = document.createElement('div');
  head.className = 'feed-head';
  const title = document.createElement('h2');
  title.id = 'feed-title';
  title.className = 'feed-title';
  title.textContent = 'Trending now';
  const shares = document.createElement('p');
  shares.className = 'feed-shares';
  const count = document.createElement('strong');
  count.className = 'share-count';
  shares.append(count, ' shares of the tip');
  head.append(title, shares);

  const posts = document.createElement('ol');
  posts.className = 'feed-posts';
  // New posts are announced politely; the share count is not (it changes every second).
  posts.setAttribute('role', 'log');
  posts.setAttribute('aria-label', 'Posts about the tip');
  posts.tabIndex = 0;
  const empty = document.createElement('p');
  empty.className = 'feed-empty';
  empty.textContent = (scenario.rumours ?? []).length === 0 ? 'No posts to show.' : 'No posts yet.';

  phone.append(head, posts, empty);
  fillFeed(phone, scenario, elapsed, false);
  return phone;
}

/** Brings every phone under `root` up to `elapsed` seconds. */
export function updateFeeds(root: ParentNode, scenario: ScenarioView, elapsed: number): void {
  root.querySelectorAll<HTMLElement>('[data-feed]').forEach((phone) => {
    fillFeed(phone, scenario, elapsed, true);
  });
}

function fillFeed(
  phone: HTMLElement,
  scenario: ScenarioView,
  elapsed: number,
  live: boolean,
): void {
  const count = phone.querySelector('.share-count');
  if (count) count.textContent = formatShares(shareCount(scenario, elapsed));
  const list = phone.querySelector<HTMLOListElement>('.feed-posts');
  if (!list) return;
  const due = postsBy(scenario, elapsed);
  const shown = list.childElementCount;
  // Newest first, like a feed.
  for (const post of due.slice(shown)) {
    const item = renderPost(post);
    if (live) {
      item.classList.add('fresh');
      phone.classList.remove('buzz');
      // Restart the buzz for each new post.
      void phone.offsetWidth;
      phone.classList.add('buzz');
    }
    list.prepend(item);
  }
  const empty = phone.querySelector<HTMLElement>('.feed-empty');
  if (empty) empty.hidden = due.length > 0;
}

function renderPost(post: Rumour): HTMLLIElement {
  const item = document.createElement('li');
  item.className = 'feed-post';
  if (post.author) {
    const author = document.createElement('p');
    author.className = 'feed-author';
    author.textContent = post.author;
    item.append(author);
  }
  const text = document.createElement('p');
  text.className = 'feed-text';
  text.textContent = post.text;
  item.append(text);
  return item;
}
