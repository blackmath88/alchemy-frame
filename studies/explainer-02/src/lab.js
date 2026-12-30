import { renderLab, renderLabStep } from './render-lab.js';
import { resolveLab } from './state.js';

function toggleLabToken(value, id) {
  const open = new Set((value ?? '').split(',').filter(Boolean));
  if (open.has(id)) open.delete(id);
  else open.add(id);
  return [...open].join(',');
}

export function createLabController(host, store) {
  let last = null;
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', event => {
    if (event.matches) for (const animation of host.getAnimations({ subtree: true })) animation.cancel();
  });
  host.addEventListener('click', event => {
    const state = store.getState();
    const summary = event.target.closest('summary[data-lab-panel]');
    if (summary) {
      event.preventDefault();
      store.setState({ labPanels: toggleLabToken(state.labPanels, summary.dataset.labPanel) });
      return;
    }
    const fold = event.target.closest('[data-action="toggle-fold"]');
    if (fold) {
      event.stopPropagation();
      store.setState({ labSources: toggleLabToken(state.labSources, fold.closest('[data-lab-source]').dataset.labSource) });
      return;
    }
    const link = event.target.closest('[data-lab-change]');
    if (link && !event.button && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      store.setState({ change: link.dataset.labChange, step: link.dataset.labInitial, labPanels: '', labSources: '' });
      host.querySelector('#lab-title').focus({ preventScroll: true });
      window.scrollTo(0, 0);
      return;
    }
    const control = event.target.closest('[data-lab-next]');
    if (!control) return;
    store.setState({ step: control.dataset.labNext });
  });
  return {
    hide() { last = null; },
    render(state) {
      const current = resolveLab(state.change, state.step);
      const newExperiment = last?.experiment !== current.experiment;
      const focus = host.contains(document.activeElement) ? document.activeElement : null;
      if (newExperiment) renderLab(host, current.experiment);
      if (newExperiment || last.step !== current.step) renderLabStep(host, current, newExperiment ? null : last.step);
      const panels = state.labPanels?.split(',');
      const sources = state.labSources?.split(',');
      for (const summary of host.querySelectorAll('summary[data-lab-panel]')) {
        const open = Boolean(panels?.includes(summary.dataset.labPanel));
        if (!open && summary.parentElement.open && summary.parentElement.contains(focus) && focus !== summary) {
          summary.focus({ preventScroll: true });
        }
        summary.parentElement.open = open;
      }
      for (const source of host.querySelectorAll('[data-lab-source]')) {
        const button = source.querySelector('[data-action="toggle-fold"]');
        if (!button) continue;
        const open = Boolean(sources?.includes(source.dataset.labSource));
        source.querySelector('.listing').classList.toggle('is-open', open);
        button.setAttribute('aria-expanded', String(open));
        button.dataset.closed ??= button.textContent;
        button.textContent = open ? 'Fold' : button.dataset.closed;
      }
      if (focus && !focus.isConnected) host.querySelector('#lab-title').focus({ preventScroll: true });
      last = current;
    },
  };
}
