import type { PluginScene, StoryScenePlugin } from './plugin';
import { button } from './button';
import { contact } from './contact';
import { doors } from './doors';
import { lanes } from './lanes';
import { ledger } from './ledger';
import { lights } from './lights';
import { planets } from './planets';
import { puzzle } from './puzzle';
import { system } from './system';

/** Every scene drawn in the scene box. A new scene is a new module listed here. */
export const STORY_PLUGINS: Record<PluginScene, StoryScenePlugin> = {
  puzzle,
  button,
  system,
  ledger,
  doors,
  lanes,
  planets,
  lights,
  contact,
};
