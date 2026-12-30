import { askQuestion, loadScenario, startInterviews, type Scenario } from '@viral/engine';
import mvp from '@viral/scenarios/mvp.json';
import { renderBrief, renderLoadError } from './screens/brief';
import { renderInterview, type InterviewView } from './screens/interview';

const appTitle = import.meta.env.VITE_APP_TITLE ?? 'VIRAL';
const app = document.querySelector<HTMLElement>('#app');

if (app) {
  try {
    const scenario = loadScenario(mvp);
    document.title = `${scenario.title} · ${appTitle}`;
    app.replaceChildren(renderBrief(scenario, () => startInterview(app, scenario)));
  } catch (error) {
    console.error(error);
    app.replaceChildren(renderLoadError(error));
  }
}

/** Interview loop: the engine owns the rules; this only re-renders its state. */
function startInterview(root: HTMLElement, scenario: Scenario): void {
  const npc = scenario.npcs[0];
  if (!npc) return;

  const show = (view: Omit<InterviewView, 'onAsk'>) => {
    root.replaceChildren(
      renderInterview({
        ...view,
        onAsk: (npcId, choiceIndex) => {
          const result = askQuestion(scenario, view.state, npcId, choiceIndex);
          if (!result.ok) return;
          const angle = npc.dialogue[choiceIndex]?.angle ?? '';
          show({ ...view, state: result.state, lastReply: { angle, reply: result.reply } });
        },
      }),
    );
  };
  show({ scenario, state: startInterviews(scenario), npc });
}
