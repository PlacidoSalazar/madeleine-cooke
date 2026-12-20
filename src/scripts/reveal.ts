/*
  Staggered fade-in on scroll.

  Markup contract (styles live in global.css):
    data-reveal-group          container: its targets are revealed together, one after another, when it enters the viewport
      data-reveal-step="90"    ms between targets (default 90)
      data-reveal-delay="0"    ms before the first target (default 0)
      data-reveal-trigger="#id"  watch this element instead of the group
    data-reveal                the element itself is a target
    data-reveal="fade"         target that only fades (no upward drift): full-bleed photos, the header
    data-reveal="children"     every direct child is a target (paragraphs, list items, logos)

  A target outside any group reveals on its own. Each target reveals once.
  Nothing is hidden unless <html> has .js-reveal (set in Layout, skipped for prefers-reduced-motion).
*/

const root = document.documentElement;

const MAX_DELAY = 1600; // never make anyone wait longer than this for a single element
const DEFAULT_STEP = 150;
const FONT_WAIT = 700; // wait this long at most for the web fonts, so text doesn't swap mid-fade

interface Batch {
  trigger: Element;
  targets: HTMLElement[];
  base: number;
  step: number;
}

function targetsIn(scope: Element): HTMLElement[] {
  const found: HTMLElement[] = [];
  const own = scope.matches('[data-reveal]') ? [scope] : [];
  [...own, ...scope.querySelectorAll('[data-reveal]')].forEach((el) => {
    if ((el as HTMLElement).dataset.reveal === 'children') {
      found.push(...(Array.from(el.children) as HTMLElement[]));
    } else {
      found.push(el as HTMLElement);
    }
  });
  return found;
}

function collect(): Batch[] {
  const batches: Batch[] = [];

  document.querySelectorAll<HTMLElement>('[data-reveal-group]').forEach((group) => {
    // data-reveal-trigger: watch another element instead of the group (the sticky footer is
    // always "in view" behind the page, so it follows the sentinel at the end of <main>)
    const triggerSelector = group.dataset.revealTrigger;
    batches.push({
      trigger: (triggerSelector && document.querySelector(triggerSelector)) || group,
      targets: targetsIn(group),
      base: Number(group.dataset.revealDelay ?? 0),
      step: Number(group.dataset.revealStep ?? DEFAULT_STEP),
    });
  });

  // Targets that don't belong to a group reveal alone
  document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
    if (el.closest('[data-reveal-group]')) return;
    batches.push({ trigger: el, targets: targetsIn(el), base: 0, step: DEFAULT_STEP });
  });

  return batches;
}

function show(batch: Batch, instant = false) {
  batch.targets.forEach((el, i) => {
    const delay = instant ? 0 : Math.min(batch.base + i * batch.step, MAX_DELAY);
    el.style.setProperty('--reveal-delay', `${delay}ms`);
  });
  // Next frame, so the delay is applied before the transition starts
  requestAnimationFrame(() => batch.targets.forEach((el) => el.classList.add('is-revealed')));
}

async function init() {
  const batches = collect();
  if (!batches.length) return;

  await Promise.race([
    document.fonts?.ready ?? Promise.resolve(),
    new Promise((resolve) => setTimeout(resolve, FONT_WAIT)),
  ]);

  const byTrigger = new Map(batches.map((b) => [b.trigger, b]));

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const batch = byTrigger.get(entry.target);
        if (!batch) return;
        if (entry.isIntersecting) {
          show(batch);
          observer.unobserve(entry.target);
        } else if (entry.boundingClientRect.bottom < 0) {
          // Already scrolled past (reload mid-page, anchor jump): reveal without ceremony
          show(batch, true);
          observer.unobserve(entry.target);
        }
      });
    },
    // The element has to be well inside the viewport before it starts, not just touching its edge
    { rootMargin: '0px 0px -8% 0px', threshold: 0 },
  );

  batches.forEach((b) => observer.observe(b.trigger));
  root.dataset.revealReady = 'true';
}

if (root.classList.contains('js-reveal')) init();
