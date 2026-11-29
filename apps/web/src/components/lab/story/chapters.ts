import type { ExperienceEntry, SkillCategory } from '@/lib/types';
import type { LabWork } from '../work';
import {
  fillStory,
  roleLinkLabel,
  STORY_SCENES,
  type currentRole,
  type StoryChapter,
  type StoryScene,
  type StoryValues,
} from '../story';

export type DrawerKind = 'skills' | 'role' | 'projects' | 'contact';
export type ChapterLink =
  { type: 'drawer'; drawer: DrawerKind; label: string } | { type: 'url'; label: string; url: string };

/** A story chapter with its tokens filled in, ready to show. Texts that cannot be filled are null. */
export type Chapter = {
  id: string;
  scene: StoryScene;
  /** Two digits, counting from the name. */
  number: string;
  /** What the rail and the chapter index call this chapter. */
  label: string;
  title: string | null;
  line: string | null;
  link: ChapterLink | null;
  /** The figure caption beside the scene, for chapters drawn in the scene box. */
  note: string | null;
};

export type DrawerContent = {
  name: string;
  skills: SkillCategory[];
  role: ExperienceEntry | null;
  works: LabWork[];
  contactForm: boolean;
};

/** Which drawers have anything to show, so chapters only link to those. */
export function availableDrawers({ skills, role, works, contactForm }: DrawerContent) {
  return {
    skills: skills.some((category) => category.skills.length > 0),
    role: !!role,
    projects: works.length > 0,
    contact: contactForm,
  } satisfies Record<DrawerKind, boolean>;
}

type StoryContext = {
  name: string;
  values: StoryValues;
  current: ReturnType<typeof currentRole>;
  /** Drawers that have something to show; links to the others are left out. */
  drawers: Record<DrawerKind, boolean>;
};

const UNBOXED_SCENES = new Set<StoryScene>(['name', 'face']);

function resolveLink(
  link: StoryChapter['link'],
  { values, current, drawers }: StoryContext,
): ChapterLink | null {
  if (link.type === 'none') return null;
  if (link.type === 'role') {
    const label = drawers.role ? roleLinkLabel(current) : null;
    return label ? { type: 'drawer', drawer: 'role', label } : null;
  }
  const label = fillStory(link.label, values);
  if (!label) return null;
  if (link.type === 'url') return { type: 'url', label, url: link.url };
  return drawers[link.type] ? { type: 'drawer', drawer: link.type, label } : null;
}

export function resolveChapters(story: readonly StoryChapter[], context: StoryContext): Chapter[] {
  return story.map((chapter, index) => {
    const title = chapter.title.trim() ? fillStory(chapter.title, context.values) : null;
    const line = chapter.line.trim() ? fillStory(chapter.line, context.values) : null;
    const scene = STORY_SCENES.find(({ key }) => key === chapter.scene);
    return {
      id: chapter.id,
      scene: chapter.scene,
      number: String(index + 1).padStart(2, '0'),
      label: chapter.scene === 'name' ? context.name : (title ?? scene?.label ?? chapter.id),
      title,
      line,
      link: resolveLink(chapter.link, context),
      note: UNBOXED_SCENES.has(chapter.scene) ? null : (scene?.description ?? null),
    };
  });
}
