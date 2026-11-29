export const STORY_SCENES = [
  { key: 'name', label: 'Name', description: 'Your name forms' },
  { key: 'puzzle', label: 'Puzzle', description: 'Puzzle tiles solve themselves' },
  { key: 'button', label: 'Button', description: 'An app screen and its button' },
  { key: 'system', label: 'System', description: 'Requests fly through a living system' },
  { key: 'ledger', label: 'Ledger', description: 'Columns that always balance' },
  { key: 'doors', label: 'Doors', description: 'Rooms and locked doors' },
  { key: 'lanes', label: 'Lanes', description: 'Thousands of lanes, no collisions' },
  { key: 'planets', label: 'Planets', description: 'Projects as planets with live GitHub stars' },
  { key: 'lights', label: 'Lights', description: 'A field of lights reaching people' },
  { key: 'face', label: 'Face', description: 'Your face, the finale' },
  { key: 'contact', label: 'Contact', description: 'A way to get in touch' },
] as const;

export type StoryScene = (typeof STORY_SCENES)[number]['key'];
export type StoryLink =
  | { type: 'none' }
  | { type: 'role' }
  | { type: 'skills' | 'projects' | 'contact'; label: string }
  | { type: 'url'; label: string; url: string };
export type StoryChapter = { id: string; scene: StoryScene; title: string; line: string; link: StoryLink };

export const STARTING_STORY: StoryChapter[] = [
  { id: 'name', scene: 'name', title: '', line: 'Backend engineer. Puzzle solver.', link: { type: 'none' } },
  {
    id: 'spark',
    scene: 'puzzle',
    title: 'It started with a small puzzle game.',
    line: 'Watching it work felt like magic.',
    link: { type: 'none' },
  },
  {
    id: 'button',
    scene: 'button',
    title: 'You see a button.',
    line: 'Simple, on purpose.',
    link: { type: 'none' },
  },
  {
    id: 'behind',
    scene: 'system',
    title: 'Behind it, a hundred things happen.',
    line: "That's where I work.",
    link: { type: 'skills', label: 'The stack behind it' },
  },
  {
    id: 'right',
    scene: 'ledger',
    title: 'Systems that have to be right.',
    line: 'Where a small mistake costs real money.',
    link: { type: 'role' },
  },
  {
    id: 'doors',
    scene: 'doors',
    title: 'Doors that open only for the right people.',
    line: 'Access that never leaks.',
    link: { type: 'none' },
  },
  {
    id: 'scale',
    scene: 'lanes',
    title: 'Puzzles, just bigger.',
    line: 'Same kick as that first game. Now at scale.',
    link: { type: 'none' },
  },
  {
    id: 'own',
    scene: 'planets',
    title: 'And things I build on my own.',
    line: '{projects} projects, still shipping.',
    link: { type: 'projects', label: 'See the work' },
  },
  {
    id: 'next',
    scene: 'lights',
    title: 'Next: something people actually use.',
    line: "A product that makes a real difference in people's lives.",
    link: { type: 'none' },
  },
  {
    id: 'life',
    scene: 'face',
    title: 'One life. Just one.',
    line: 'Spend it building what you believe in, and follow your heart.',
    link: { type: 'none' },
  },
  {
    id: 'hello',
    scene: 'contact',
    title: "Let's build something.",
    line: 'I usually reply within a day.',
    link: { type: 'contact', label: 'Write a message' },
  },
];

export const STORY_TOKENS = ['name', 'projects', 'role', 'company'] as const;
type StoryToken = (typeof STORY_TOKENS)[number];
export type StoryValues = Partial<{
  name: string | null;
  projects: string | number | null;
  role: string | null;
  company: string | null;
}>;
type CurrentRole = { role: string; company: string };

export function currentRole(experience: readonly { period: string; title: string; organization: string }[]) {
  const entry = experience.find(({ period }) => /present|current|now/i.test(period));
  return entry ? { role: entry.title, company: entry.organization } : null;
}

const storyTokenPattern = new RegExp(`\\{(${STORY_TOKENS.join('|')})\\}`, 'g');

export function fillStory(text: string, values: StoryValues) {
  let missing = false;
  const filled = text.replace(storyTokenPattern, (token, key: StoryToken) => {
    const value = values[key];
    if (value == null || value === '') {
      missing = true;
      return token;
    }
    return String(value);
  });
  return missing ? null : filled;
}

export function roleLinkLabel(current: CurrentRole | null) {
  return current ? `Now: ${current.role} at ${current.company}` : null;
}
