import { EVIDENCE_KINDS } from './story.js';
import { escapeHtml, getCapability } from './content.js';
import { WORLD_SCENES } from './illustrations.js';
import { storyArt } from './story-art.js';

// What the visitor did in each scene, kept while they look around elsewhere.
const progress = { step: {}, closing: { stop: true }, campaign: 'music' };

function closingResults(state) {
  const ticket = state.cancel
    ? ['No. The ticket is refused.', 'The picture itself is still there.']
    : state.erase
      ? ['No. There is nothing left to collect.', 'No run in this repository does this.']
      : state.release
        ? ['Nobody has tested that.', 'The files stay, but no run collected a picture with a ticket after the resources were gone.']
        : ['Yes.', state.stop ? 'The ticket still worked after the festival went back to one station.' : 'The booths are still open.'];
  if (state.cancel && state.erase) ticket[1] = 'And the files are gone too. No run in this repository deletes them.';
  return ticket;
}

function stepBody(scene) {
  const index = progress.step[scene.id] ?? 0;
  const step = scene.steps[index];
  return `
    <div class="story-result" aria-live="polite">
      <p class="story-outcome">${escapeHtml(step.result)}</p>
      <p>${escapeHtml(step.detail)}</p>
    </div>
    <div class="story-actions">
      <button type="button" class="${index === scene.steps.length - 1 ? 'secondary-btn' : 'primary-btn'}" data-story="step">${escapeHtml(step.next)}</button>
      ${scene.appLabel ? `<button type="button" class="text-btn" data-story="app">${escapeHtml(scene.appLabel)}</button>` : ''}
    </div>`;
}

function closingBody(scene) {
  const [result, detail] = closingResults(progress.closing);
  return `
    <div class="story-result" aria-live="polite">
      <p class="story-outcome">${escapeHtml(result)}</p>
      <p>${escapeHtml(detail)}</p>
    </div>
    <div class="switches" role="group" aria-label="Four separate decisions">
      ${scene.decisions.map(({ id, label, note }) => `
        <button type="button" role="switch" aria-checked="${Boolean(progress.closing[id])}" data-decision="${id}">
          <span class="switch" aria-hidden="true"></span><strong>${escapeHtml(label)}</strong><small>${escapeHtml(note)}</small>
        </button>`).join('')}
    </div>`;
}

function campaignBody(scene) {
  const current = scene.campaigns[progress.campaign];
  const list = (items) => `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
  return `
    <div class="picker" role="group" aria-label="Choose a team">
      ${Object.entries(scene.campaigns).map(([id, { name }]) => `<button type="button" aria-pressed="${id === progress.campaign}" data-campaign="${id}">${name}</button>`).join('')}
    </div>
    <dl class="campaign" aria-live="polite">
      <div><dt>＝ Already there</dt><dd>${list(current.reuse)}</dd></div>
      <div><dt>≈ Only a setting</dt><dd>${list(current.set)}</dd></div>
      <div class="is-missing"><dt>× Not written yet</dt><dd>${list(current.write)}</dd></div>
      <div><dt>? Who has to say yes</dt><dd>${escapeHtml(current.ask)}</dd></div>
    </dl>`;
}

export function renderStoryScene(container, scene, ctx) {
  const kind = EVIDENCE_KINDS[scene.kind];
  const paint = (focus) => {
    const artState = scene.steps ? (progress.step[scene.id] ?? 0) : scene.decisions ? progress.closing : progress.campaign;
    const body = scene.steps ? stepBody(scene) : scene.decisions ? closingBody(scene) : campaignBody(scene);
    container.innerHTML = `
      <div class="scene" data-scene="${scene.id}">
        <figure>
          ${storyArt(scene.id, artState, WORLD_SCENES.enterprise)}
          <figcaption><strong>${kind.symbol} ${kind.label}.</strong> ${kind.note}</figcaption>
        </figure>
        <div class="scene-body">
          <blockquote><p>“${escapeHtml(scene.ask)}”</p><footer>${escapeHtml(scene.who)}</footer></blockquote>
          ${body}
        </div>
        <footer class="scene-foot">
          <p>${escapeHtml(scene.learn)}</p>
          ${scene.dig ? `<a class="dig-link" data-go href="${escapeHtml(scene.dig.hash)}">${escapeHtml(scene.dig.label)} →</a>` : ''}
          <button type="button" class="text-btn" data-story="compare">Compare the code of all three worlds: ${escapeHtml(getCapability(scene.cap).name)} →</button>
          ${ctx.nextLabel ? `<button type="button" class="next-btn" data-story="next">Next: ${escapeHtml(ctx.nextLabel)} →</button>` : ''}
        </footer>
      </div>`;
    if (focus) container.querySelector(focus)?.focus({ preventScroll: true });
  };
  container.onclick = (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { story, decision, campaign } = button.dataset;
    if (story === 'step') {
      progress.step[scene.id] = ((progress.step[scene.id] ?? 0) + 1) % scene.steps.length;
      paint('[data-story="step"]');
    } else if (decision) {
      progress.closing[decision] = !progress.closing[decision];
      paint(`[data-decision="${decision}"]`);
    } else if (campaign) {
      progress.campaign = campaign;
      paint(`[data-campaign="${campaign}"]`);
    } else if (story === 'app') ctx.onOpenApp(scene.world, button);
    else if (story === 'compare') ctx.onOpenCompare(scene.cap, scene.world);
    else if (story === 'next') ctx.onNext();
  };
  paint();
}
