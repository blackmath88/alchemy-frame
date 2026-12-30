import { lab } from '../content.generated.js';
import { escapeHtml, getExcerpt } from './content.js';
import { renderListing } from './render-code.js';
import { serializeStateToHash } from './state.js';

const labEsc = escapeHtml;
const labNum = (amount, noun) => `${amount} ${noun}${amount === 1 ? '' : 's'}`;
const labMono = value => `<code>${labEsc(String(value))}</code>`;
const labResourceIds = Object.keys(lab.words.resources);
const labBoothSlots = Math.max(...lab.experiments.flatMap(item => item.steps.map(step => step.stations)));
const labFileKinds = { written: 'Written', rewritten: 'Rewritten', removed: 'Deleted', untouched: 'Identical' };
const labSymbols = [
  '<path fill="var(--blue-tint)" d="M12 20l15-9h12l5 4h30v33l-14 8H12z"/><path fill="white" d="M12 27h15l5-4h39l-11 33H12z"/><path d="M25 35h26m-26 7h20"/>',
  '<path fill="var(--blue-tint)" d="M18 18v31c0 12 48 12 48 0V18"/><ellipse fill="white" cx="42" cy="18" rx="24" ry="9"/><path d="M18 29c0 12 48 12 48 0M18 39c0 12 48 12 48 0"/>',
  '<path fill="var(--blue-tint)" d="M10 28l13-10h48l4 10-9 25H18z"/><path fill="white" d="M10 28h17l4 7h25l4-7h15l-9 25H18zM30 10h26v12H30z"/><path d="M37 15h12"/>',
];

const labHref = (experiment, step = experiment.initial) => serializeStateToHash({ view: 'lab', change: experiment.id, step });
const labExcerpt = (id, tag, options) => `<div data-lab-source="${tag}-${labEsc(id)}">${renderListing([id], options)}</div>`;
const labFold = (id, label, markup) => `<details class="lab-fold"><summary data-lab-panel="${id}">${labEsc(label)}</summary><div class="lab-fold-body">${markup}</div></details>`;

function labEngine(id) {
  const { package: name, version } = lab.engine;
  const quotation = lab.engine.excerpts[id];
  const [start, end] = quotation.lines;
  const lines = quotation.text.split('\n');
  const depth = line => line.match(/^ */)[0].length;
  const base = Math.min(...lines.map(depth));
  return `<figure class="listing"><pre><code>${lines.map((line, index) => {
    const n = start + index;
    return `<span class="code-line${quotation.highlight.includes(n) ? ' is-key' : ''}"><span class="ln">${n}</span><span class="src" style="--folded-indent:${depth(line) - base}ch">${labEsc(line.trim())}</span></span>`;
  }).join('')}</code></pre><figcaption><a class="source-link" href="https://unpkg.com/${labEsc(name)}@${labEsc(version)}/${labEsc(quotation.path)}#L${start}-L${end}" target="_blank" rel="noopener">${labEsc(quotation.path)}:${start}–${end}</a></figcaption></figure>`;
}

function labDetails(experiment) {
  const groups = lab.roles.reduce((map, role) => {
    if (!map.has(role.who)) map.set(role.who, []);
    map.get(role.who).push(role);
    return map;
  }, new Map());
  const roles = `${[...groups].map(([who, questions]) => `<section class="lab-role-group"><h3>${labEsc(who)}</h3><div class="lab-role-grid">
      ${questions.map(role => `<div class="lab-role">
        <h4>${labEsc(role.question)}</h4><p>${labEsc(role.answer)}</p>
        ${labExcerpt(role.excerpt, 'role')}
      </div>`).join('')}
    </div></section>`).join('')}`;
  const { deeper, simpler, stable } = lab;
  const plan = `<p class="lab-conclusion">${labEsc(deeper.lesson)}</p>
    <ol class="lab-plan-notes">${deeper.steps.map(item => `<li><p>${labEsc(item.text)}</p>
      ${item.engine ? labEngine(item.engine) : labExcerpt(item.excerpt, 'plan', { focus: item.focus })}</li>`).join('')}</ol>
    <div class="lab-plan-trial"><h3>One hint, tried in a temporary copy</h3><p>${labEsc(deeper.test.text)}</p>
      <dl class="lab-file-trial">${Object.entries(stable.plan).map(([id, action]) => `<div><dt>${labEsc(lab.words.resources[id].name)}</dt><dd>${labEsc(lab.words.actions[action])}</dd></div>`).join('')}</dl>
      <pre class="lab-command"><code>${labEsc(stable.with)}</code></pre>${labEngine(deeper.test.engine)}</div>`;
  const plain = `<p>${labEsc(simpler.text)}</p>${labExcerpt(simpler.excerpt, 'plain', { focus: Array.from({ length: getExcerpt(simpler.excerpt).lines[1] - getExcerpt(simpler.excerpt).lines[0] + 1 }, (_, i) => getExcerpt(simpler.excerpt).lines[0] + i) })}<p>${labEsc(simpler.worth)}</p>`;
  const repeat = `<p>Nothing runs when you press the control. Earlier steps keep their original recorded totals. These commands make a fresh run and compare it with the recording.</p>
    <pre class="lab-command"><code>git clone --branch study/frame-html-explainer-02 https://github.com/blackmath88/alchemy-frame
cd alchemy-frame
npm ci --prefix companion --ignore-scripts --legacy-peer-deps
node ${labEsc(lab.recorder)}</code></pre>
    <p>Alchemy ${labMono(lab.pins.alchemy)} · Effect ${labMono(lab.pins.effect)}. The recorder needs Node 22.18 or newer.</p>
    <ul class="lab-record-limits">${lab.limits.map(limit => `<li>${labEsc(limit)}</li>`).join('')}</ul>
    <p class="lab-digest">SHA-256 of <code>recorded.json</code>: ${labMono(lab.recordingDigest)}</p>`;
  return `<div class="lab-deep" aria-label="Read the evidence">
    ${labFold('roles', 'Who does what?', roles)}
    ${labFold('plan', deeper.title, plan)}
    ${labFold('simpler', simpler.title, plain)}
    ${labFold('repeat', 'Repeat the recorded run', repeat)}
  </div>`;
}

export function renderLab(host, experiment) {
  host.innerHTML = `
    <nav class="lab-index" aria-label="Experiments">
      <ol>${lab.experiments.map(item => `<li><a href="${labHref(item)}" data-lab-change="${labEsc(item.id)}" data-lab-initial="${labEsc(item.initial)}" ${item === experiment ? 'aria-current="page"' : ''}>
        <span>${labEsc(item.scale)}</span><strong>${labEsc(item.title)}</strong></a></li>`).join('')}</ol>
    </nav>
    <header class="lab-heading">
      <h1 id="lab-title" tabindex="-1">${labEsc(experiment.question)}</h1>
      <p class="lab-intro">${labEsc(lab.intro)}</p>
    </header>
    <div class="lab-spread">
      <figure class="lab-stage" aria-label="Cutaway drawing of the booths and managed resources">${labStage()}</figure>
      <section class="lab-declaration" aria-label="Declaration">
        <p class="lab-label">What you ask for</p>
        <div class="lab-input"></div>
        <div class="lab-controls"><button type="button" class="lab-action" data-lab-next></button><p class="lab-rewind" hidden>Returns to an earlier recording.</p></div>
        <div class="lab-source" data-lab-source="declaration"></div>
      </section>
      <section class="lab-result" aria-label="Recorded outcome" aria-live="polite" aria-atomic="true"></section>
      <section class="lab-receipt" aria-label="Plan and disk comparison"></section>
    </div>
    ${labDetails(experiment)}`;
}

function labStage() {
  const marks = '<path class="lab-mark" d="M3 19V6h12m54 0h12v13M3 46v13h12m54 0h12V46"/>';
  return `
    <div class="lab-layer"><span>What guests see</span><strong data-lab-booth-count></strong></div>
    <div class="lab-booths" aria-hidden="true" style="--booth-slots:${labBoothSlots}">
      ${Array.from({ length: labBoothSlots }, () => '<span class="lab-booth"><svg viewBox="-1 -18 64 92" hidden><use href="#booth-unit"/></svg></span>').join('')}
    </div>
    <div class="lab-floor" aria-hidden="true">
      <svg width="100%" height="10"><defs><pattern id="lab-hatch" width="9" height="10" patternUnits="userSpaceOnUse"><path d="M-5 10 5 0M4 10 14 0" fill="none" stroke="currentColor" stroke-width=".65"/></pattern></defs><rect width="100%" height="10" fill="url(#lab-hatch)"/></svg>
    </div>
    <div class="lab-layer lab-underground"><span>What Alchemy manages</span><strong data-lab-resource-count></strong></div>
    <div class="lab-foundation">
      ${labResourceIds.map((id, i) => `<div class="lab-footing" data-slot="${labEsc(id)}">
          <div class="lab-footing-art">
            <svg viewBox="0 0 84 65" aria-hidden="true" hidden><g fill="none" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round">${labSymbols[i]}${marks}</g></svg>
            <span class="lab-vacancy" aria-hidden="true"></span>
          </div><strong hidden>${labEsc(lab.words.resources[id].name)}</strong>
          <p class="lab-fate"></p>
        </div>`).join('')}
      <svg class="lab-dependencies" viewBox="0 0 ${100 * labResourceIds.length} 44" preserveAspectRatio="none" aria-hidden="true"></svg>
    </div>
    <figcaption class="lab-drawing-note"></figcaption>`;
}

// What the plan said about a resource, and what really happened to its file.
function labFate(step, resource) {
  if (!resource) return '';
  const { written, rewritten, removed, untouched, action } = resource;
  const [fate, files] = written.length ? ['written', written] : rewritten.length ? ['rewritten', rewritten] : removed.length ? ['deleted', removed] : ['identical', untouched];
  const file = files.at(-1)?.split('/').at(-1);
  // A resource nobody removed, without a single file left on disk.
  if (!file && action === 'noop') return `<span>${labEsc(lab.words.plans[action])}</span><span class="is-lost">folder missing</span>`;
  return `${step.hasPlan ? `<span>${labEsc(lab.words.plans[action])}</span>` : ''}${file ? `<span${fate === 'identical' ? '' : ' class="is-changed"'}>${labMono(file).replace(/\.(\w+)</, '<wbr>.$1<')} ${fate === 'identical' ? 'unchanged' : fate}</span>` : ''}`;
}

function labUpdateStage(stage, step) {
  const active = step.resources.filter(resource => resource.present);
  const links = active.filter(resource => active.some(other => resource.dependsOn === other.id));
  const slot = id => (labResourceIds.indexOf(id) + .5) * 100;
  stage.querySelector('[data-lab-booth-count]').textContent = step.registered ? labNum(step.stations, 'booth') : 'no settings left';
  stage.querySelector('[data-lab-resource-count]').textContent = labNum(active.length, 'resource');
  stage.querySelectorAll('.lab-booth svg').forEach((svg, i) => svg.toggleAttribute('hidden', i >= step.stations));
  for (const footing of stage.querySelectorAll('[data-slot]')) {
    const resource = active.find(item => item.id === footing.dataset.slot);
    const diskChanged = resource && (resource.written.length || resource.rewritten.length || resource.removed.length);
    if (resource) footing.dataset.labResource = resource.id;
    else delete footing.dataset.labResource;
    if (diskChanged || resource?.plannedChange) footing.dataset.mark = diskChanged ? 'disk' : 'plan';
    else delete footing.dataset.mark;
    footing.querySelector('svg').toggleAttribute('hidden', !resource);
    footing.querySelector('strong').hidden = !step.resources.some(item => item.id === footing.dataset.slot);
    footing.classList.toggle('is-gone', !resource);
    footing.querySelector('.lab-vacancy').hidden = Boolean(resource) || !step.resources.some(item => item.id === footing.dataset.slot);
    footing.querySelector('.lab-fate').innerHTML = labFate(step, step.resources.find(item => item.id === footing.dataset.slot));
    footing.classList.toggle('is-lost', Boolean(footing.querySelector('.lab-fate .is-lost')));
  }
  stage.querySelector('.lab-dependencies').innerHTML = links.map((link, index) => {
    const target = slot(link.dependsOn);
    return `<path d="M${slot(link.id)} 31V${13 - index * 7}H${target}V31M${target - 2} 27l2 4 2-4"/>`;
  }).join('');
  const dependence = links.length
    ? `${links.map(item => item.name).join(' and ')} ${links.length > 1 ? 'live' : 'lives'} in the workspace folder${step.counts.update ? `, so Alchemy looks at ${links.length > 1 ? 'them' : 'it'} too` : ''}.` : '';
  const job = step.jobs && `${labNum(step.jobs.jobsAfter, 'digital job')}${step.jobs.completion ? ` · ${step.jobs.completion}` : ''}${step.jobs.physicalPrint === false ? ' · No paper came out' : ''}`;
  stage.querySelector('figcaption').innerHTML = `<span>${labEsc(dependence)}</span>${job ? `<strong>${labEsc(job)}</strong>` : ''}`;
}

function labReceipt(experiment, step) {
  const files = item => Object.entries(labFileKinds).flatMap(([kind, label]) => item[kind].map(file => `<span>${label}: ${labMono(file)}</span>`)).join('');
  const unassigned = { ...step.otherFiles, untouched: [] };
  const other = files(unassigned);
  return `<p class="lab-lesson">${labEsc(step.lesson ?? experiment.conclusion)}</p>
    <div class="lab-plan">${step.hasPlan ? `<span>In the plan:</span> ${Object.entries(step.counts).filter(([, count]) => count).map(([key, count]) => `<span><b>${count}</b> ${labEsc(lab.words.actions[key])}</span>`).join('')}` : 'No plan ran for this step.'} <span>On disk: <b>${step.filesChanged}</b> ${step.filesChanged === 1 ? 'file' : 'files'} changed</span></div>
    <details class="lab-every"><summary>Every resource and file</summary>
    <dl class="lab-files">${step.resources.map(resource => `<div>
      <dt>${labEsc(resource.name)} <span>${labMono(`${resource.type} “${resource.id}”`)}</span></dt>
      <dd>${files(resource)}</dd>
    </div>`).join('')}${other ? `<div><dt>Other installation files</dt><dd>${other}</dd></div>` : ''}</dl></details>`;
}

function labOutcome(experiment, step, first) {
  const stations = admitted => step.access.filter(item => item.admitted === admitted).map(item => item.id).join(', ');
  return `<p class="lab-label">What happened</p>
    <h2>${labEsc(step.say)}</h2>
    <p>${labEsc(step.more)}</p>
    ${step.access ? `<div class="lab-checks"><p><b>Admission</b> <span>Let in: ${labEsc(stations(true) || 'none')}. Refused: ${labEsc(stations(false) || 'none')}.</span></p>
    <p><b>Photos</b> <span>${step.after ? 'Earlier check: ' : ''}${step.savedAndReadBack} new ${step.savedAndReadBack === 1 ? 'picture' : 'pictures'} saved and read back${step.photosKept > step.savedAndReadBack ? `, plus ${step.photosKept - step.savedAndReadBack} from before` : ''}.</span></p></div>` : ''}
    ${step.jobs ? `<div class="lab-checks"><p><b>Queue</b> <span>${labNum(step.jobs.jobsAfter, 'job')}${step.jobs.completion ? ` · ${labEsc(step.jobs.completion)}` : ''}</span></p>
    <p><b>Spool</b> <span>${labNum(step.jobs.documentsAfter, 'digital document')}${step.jobs.physicalPrint === false ? ' · No paper came out' : ''}</span></p></div>` : ''}
    ${step.needs ? `<div class="lab-checks"><p><b>Missing</b> <span>${labEsc(step.needs)}</span></p></div>` : ''}
    <p class="lab-limit"><b>Limit of the recording.</b> ${labEsc(experiment.unproven)}</p>`;
}

function labInput(experiment, step, previousStep) {
  if (experiment.choices) {
    const key = step.field;
    return `<dl class="lab-request"><div><dt>${labMono(key)}</dt>
      <dd><span>Asked</span>${labMono(step.asked[key])}</dd>
      <dd><span>Registered</span>${Object.hasOwn(step.registered, key) ? labMono(step.registered[key]) : 'Not registered'}</dd></div></dl>`;
  }
  const displayValue = item => item.value ?? item.resources.filter(resource => resource.present).length;
  const value = displayValue(step);
  const from = previousStep ? displayValue(previousStep) : null;
  const arg = step.value !== undefined;
  return `<span class="lab-property">${arg ? labEsc(experiment.property) : 'Managed resources'} ${arg ? '<span>· Value passed in</span>' : ''}</span>
    <div class="lab-value${typeof value === 'string' ? ' lab-value-word' : ''}">${from != null && from !== value ? `<span>${labEsc(String(from))} →</span> ` : ''}<strong>${labEsc(String(value))}</strong></div>`;
}

export function renderLabStep(host, { experiment, step }, previous) {
  for (const animation of host.getAnimations({ subtree: true })) animation.cancel();
  const first = experiment.steps.find(item => item.id === experiment.initial);
  host.dataset.choices = String(Boolean(experiment.choices));
  host.dataset.labStep = step.id;
  const next = experiment.steps[experiment.steps.indexOf(step) + 1] ?? first;
  const nextStep = step.replayTo ? experiment.steps.find(item => item.id === step.replayTo) : next;
  const input = host.querySelector('.lab-input');
  input.innerHTML = labInput(experiment, step, experiment.steps[experiment.steps.indexOf(step) - 1]);
  const button = host.querySelector('[data-lab-next]');
  host.querySelector('.lab-rewind').hidden = Boolean(experiment.choices) || experiment.steps.indexOf(nextStep) > experiment.steps.indexOf(step);
  button.hidden = Boolean(experiment.choices);
  if (experiment.choices) {
    const controls = button.parentElement;
    if (!controls.querySelector('.lab-choices')) {
      controls.insertAdjacentHTML('beforeend', `<div class="lab-choices" role="group" aria-label="Requests">${experiment.steps.map(option => `<button type="button" class="lab-choice" data-lab-next="${labEsc(option.id)}">${labEsc(option.action)}</button>`).join('')}</div>`);
    }
    controls.querySelectorAll('.lab-choice').forEach(choice => choice.setAttribute('aria-pressed', String(choice.dataset.labNext === step.id)));
  } else {
    button.dataset.labNext = nextStep.id;
    button.innerHTML = `<span>${labEsc(nextStep.action)}</span><span aria-hidden="true">→</span>`;
  }
  const stage = host.querySelector('.lab-stage');
  labUpdateStage(stage, step);
  const source = host.querySelector('.lab-source');
  const excerpt = step.excerpt ?? experiment.declaration;
  const quote = [excerpt, step.focus, step.also].join();
  if (source.dataset.excerpt !== quote) {
    source.dataset.excerpt = quote;
    const entry = getExcerpt(excerpt);
    source.innerHTML = `<p class="lab-label">${labEsc(step.sourceLabel ?? 'Declaration in source')}</p>${renderListing([excerpt], { focus: step.focus ?? entry.highlight })}
      ${step.also ? `<p class="lab-label">${labEsc(step.alsoLabel)}</p>${renderListing([step.also], { focus: getExcerpt(step.also).highlight })}` : ''}`;
  }
  host.querySelector('.lab-result').innerHTML = labOutcome(experiment, step, first);
  host.querySelector('.lab-receipt').innerHTML = labReceipt(experiment, step);
  if (previous && previous !== step && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    [...stage.querySelectorAll('.lab-booth svg:not([hidden])')].slice(previous.stations).forEach((booth, i) => {
      booth.animate([{ opacity: 0, transform: 'translateY(-9px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 230, delay: i * 27, easing: 'ease-out', fill: 'backwards' });
    });
    if (previous.value !== step.value) {
      input.querySelector('strong')?.animate([{ backgroundColor: 'var(--red-wash)' }, { backgroundColor: 'transparent' }], { duration: 230, delay: 240 });
      source.querySelector('.is-key')?.animate([{ backgroundColor: 'var(--blue-tint)' }, { backgroundColor: 'var(--blue-wash)' }], { duration: 220, delay: 255 });
    }
    for (const resource of stage.querySelectorAll('[data-mark]')) {
      const art = resource.querySelector('.lab-footing-art');
      art.animate([{ backgroundColor: 'var(--blue-tint)' }, { backgroundColor: 'transparent' }], { duration: 300, delay: 345 });
      if (!previous.resources.find(item => item.id === resource.dataset.labResource)?.present) {
        art.querySelector('svg').animate([{ opacity: 0, transform: 'translateY(-5px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 220, delay: 265, easing: 'ease-out', fill: 'backwards' });
      }
    }
  }
}
