import { lab } from '../content.generated.js'
// One address for every recorded step and every camera.
export const experimentRoutes = [
  ...lab.experiments.flatMap(experiment => experiment.steps.map(step => `#view=lab&change=${experiment.id}&step=${step.id}`)),
  '#view=lab&change=capacity&step=five&open=roles%2Cplan%2Csimpler%2Crepeat',
  ...['replay', 'webcam', 'generated'].flatMap(input => [`#view=camera&input=${input}`, `#view=camera&input=${input}&outcome=fail`]), '#view=camera&input=cabin',
]
