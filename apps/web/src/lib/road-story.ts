import type { Branch, BranchHint, Point, Road } from './road-walk';

export const roadStoryTitle = 'The Last Transfer';

const firstScene = 'deadline';

const scenes = {
  deadline: {
    prompt: 'A transit lab is hiring. Your night-bus map is unfinished, and applications close at midnight.',
    upper: {
      label: 'Send the rough map',
      outcome: 'You attach the map with a note about what still breaks. In the morning, someone from the lab asks to see it.',
      next: 'interview',
    },
    lower: {
      label: 'Ride the last bus',
      outcome: 'You take the map onto the last bus. When the driver points out a bad transfer, you look at the time. The deadline has passed.',
      next: 'driver',
    },
  },
  interview: {
    prompt: 'The lab offers one demo slot. You have time to polish the screen or test a transfer that might strand someone.',
    upper: {
      label: 'Polish the demo',
      outcome: 'The demo looks finished. Then an interviewer asks where she would wait if she missed the last connection.',
      next: 'pilot',
    },
    lower: {
      label: 'Test the transfer',
      outcome: 'You find a twenty-minute wait at a stop with no shelter. You bring the photo to the interview.',
      next: 'shelter',
    },
  },
  driver: {
    prompt: 'The driver has a handwritten list of missed connections. A librarian on the bus offers a place to share it.',
    upper: {
      label: 'Follow the driver’s notes',
      outcome: 'Several notes point to the same exposed stop. The driver offers to take you there on his next shift.',
      next: 'shelter',
    },
    lower: {
      label: 'Meet at the library',
      outcome: 'The librarian clears a table for you. By closing time, three people have marked transfers missing from the official map.',
      next: 'library',
    },
  },
  pilot: {
    prompt: 'The lab offers a paid pilot. They want to announce it next week, but the map still guesses at one connection.',
    upper: {
      label: 'Take the paid pilot',
      outcome: 'You sign for a single route and leave the uncertain connection off the first version. Launch day is already on the calendar.',
      next: 'launch',
    },
    lower: {
      label: 'Ask for a field test',
      outcome: 'The announcement moves ahead without you. An engineer from the lab joins you at the stop anyway.',
      next: 'shelter',
    },
  },
  shelter: {
    prompt: 'At the exposed stop, a rider says her phone usually dies before the last transfer. She asks if she can keep your paper map.',
    upper: {
      label: 'Print a small run',
      outcome: 'You print twenty copies. A librarian takes the last one and asks you to show her how to make corrections.',
      next: 'library',
    },
    lower: {
      label: 'Make it work offline',
      outcome: 'The map now opens in airplane mode. The rider agrees to try it on the first night you share it.',
      next: 'launch',
    },
  },
  library: {
    prompt: 'The library has a marked-up master copy. You can hand it over now or take the corrections home to build a public version.',
    upper: {
      label: 'Teach someone to edit',
      outcome: 'The librarian fixes a stop name while you watch. A week later, a timetable changes on a night you’re away.',
      next: 'handover',
    },
    lower: {
      label: 'Publish the corrections',
      outcome: 'You put the corrected map online. Someone you’ve never met sends the link to their night-shift group.',
      next: 'launch',
    },
  },
  launch: {
    prompt: 'On the first night, a rider follows the map to a stop the bus no longer serves. You see the message after midnight.',
    upper: {
      label: 'Call and check the route',
      outcome: 'The dispatcher confirms the change. You apologize to the rider and learn she walks past a safer stop on her way to work.',
      next: 'walk',
    },
    lower: {
      label: 'Pause the map',
      outcome: 'You post a notice and pull the unreliable directions. The librarian asks who can make that call when you’re asleep.',
      next: 'handover',
    },
  },
  walk: {
    prompt: 'You walk the route with the rider. The safer stop adds six minutes. A shortcut on your map goes through a locked gate.',
    upper: {
      label: 'Mark the longer walk',
      outcome: 'You change the default route. The rider asks to mark another gate that closes when her shift starts.',
      next: 'handover',
    },
    lower: {
      label: 'Record both routes',
      outcome: 'You note when the shortcut closes. At the next route change, someone volunteers to check the gate again.',
      next: 'change',
    },
  },
  handover: {
    prompt: 'Two people can now update the map. One suggests covering the next neighborhood. The other asks who will keep checking this one.',
    upper: {
      label: 'Cover one more route',
      outcome: 'The neighboring route brings new riders and a stop neither editor knows. The team has to decide what to verify first.',
      next: 'change',
    },
    lower: {
      label: 'Stay with this route',
      outcome: 'You write down who checks the map each week. By the time the seasonal timetable changes, someone else notices it first.',
      next: 'season',
    },
  },
  change: {
    prompt: 'A timetable change comes in. You have one evening to check two uncertain stops before riders need the map.',
    upper: {
      label: 'Go with a regular rider',
      outcome: 'A rider points out a transfer the timetable can’t explain. You ask if they’ll show the editors what to look for.',
      next: 'handover',
    },
    lower: {
      label: 'Mark what’s uncertain',
      outcome: 'You share the parts you can verify. By morning, someone has sent a photo of one of the new stop signs.',
      next: 'season',
    },
  },
  season: {
    prompt: 'Months later, the map is still in use. You have a free evening and another route has changed.',
    promptByOpeningChoice: {
      upper: 'Months later, the lab asks if you can check another route. The email arrives just as you’re about to go home.',
      lower: 'Months later, the driver texts you a photo of a new stop. It’s on the route you first rode together.',
    },
    upper: {
      label: 'Go see what changed',
      outcome: 'You take the bus again. A new road closure forces a transfer neither the old map nor the new timetable gets right.',
      next: 'change',
    },
    lower: {
      label: 'Leave it with the team',
      outcome: 'You close the message. The next evening, you see someone else has made the correction and asked a new volunteer to help.',
      next: 'handover',
    },
  },
} as const;

type StorySceneId = keyof typeof scenes;
type StoryChoice = { label: string; outcome: string; next: StorySceneId };
type StoryScene = { prompt: string; upper: StoryChoice; lower: StoryChoice; promptByOpeningChoice?: Record<Branch, string> };

const story: Record<StorySceneId, StoryScene> = scenes;

type Choice = {
  sceneId: StorySceneId;
  branch: Branch;
  fork: Point;
  taken: string;
  skipped: string;
  outcome: string;
  road: Road;
  untaken: BranchHint;
};

export type Walk = { sceneId: StorySceneId; fork: Point; seed: number; step: number; choices: Choice[] };
export const opening: Walk = { sceneId: firstScene, fork: { x: 0, y: 0 }, seed: 3, step: 0, choices: [] };

export function sceneAt(walk: Walk, step = walk.step): StoryScene {
  const scene = story[walk.choices[step]?.sceneId ?? walk.sceneId];
  const firstChoice = walk.choices[0]?.branch;
  return scene.promptByOpeningChoice && firstChoice
    ? { ...scene, prompt: scene.promptByOpeningChoice[firstChoice] }
    : scene;
}

export function arrive(walk: Walk, road: Road, branch: Branch, untaken: BranchHint): Walk {
  const scene = sceneAt(walk);
  const chosen = scene[branch];
  const skipped = scene[branch === 'upper' ? 'lower' : 'upper'];
  return {
    sceneId: chosen.next,
    fork: road.end,
    seed: road.seed,
    step: walk.step + 1,
    choices: [...walk.choices, {
      sceneId: walk.sceneId,
      branch,
      fork: walk.fork,
      taken: chosen.label,
      skipped: skipped.label,
      outcome: chosen.outcome,
      road,
      untaken,
    }],
  };
}
