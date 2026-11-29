'use client';

import { useId } from 'react';
import { FieldError, fieldError } from './field-error';
import {
  fillStory,
  roleLinkLabel,
  STARTING_STORY,
  STORY_SCENES,
  type StoryChapter,
  type StoryLink,
  type StoryValues,
} from './lab/story';

const linkTypes = {
  none: 'None',
  role: 'Current role',
  skills: 'Skills drawer',
  projects: 'Projects drawer',
  contact: 'Contact drawer',
  url: 'Web link',
} satisfies Record<StoryLink['type'], string>;

export function moveItem<T>(items: T[], index: number, by: number) {
  const next = [...items];
  const [item] = next.splice(index, 1);
  next.splice(index + by, 0, item);
  return next;
}

export function OrderButtons({
  label,
  index,
  count,
  firstIndex = 0,
  onMove,
}: {
  label: string;
  index: number;
  count: number;
  firstIndex?: number;
  onMove: (by: number) => void;
}) {
  return (
    <span className="studio-lineup-move">
      <button
        type="button"
        disabled={index <= firstIndex}
        onClick={() => onMove(-1)}
        aria-label={`Move ${label} up`}
      >
        ↑
      </button>
      <button
        type="button"
        disabled={index < firstIndex || index === count - 1}
        onClick={() => onMove(1)}
        aria-label={`Move ${label} down`}
      >
        ↓
      </button>
    </span>
  );
}

function changeLinkType(link: StoryLink, type: StoryLink['type']): StoryLink {
  if (link.type === type) return link;
  if (type === 'none' || type === 'role') return { type };
  const label = 'label' in link ? link.label : '';
  return type === 'url' ? { type, label, url: '' } : { type, label };
}

function startingChapter(story: StoryChapter[]): StoryChapter {
  const ids = new Set(story.map(({ id }) => id));
  let number = 1;
  while (ids.has(`chapter-${number}`)) number++;
  return { id: `chapter-${number}`, scene: 'lights', title: '', line: '', link: { type: 'none' } };
}

function previewChapter({ scene, title, line, link }: StoryChapter, values: StoryValues) {
  const fallback = {
    name: values.name || '{name}',
    projects: values.projects ?? '{projects}',
    role: values.role || '{role}',
    company: values.company || '{company}',
  };
  const linkText = link.type === 'role' ? roleLinkLabel({ role: '{role}', company: '{company}' }) : null;
  return [
    title.trim() || (scene === 'name' ? '{name}' : ''),
    line,
    'label' in link ? link.label : (linkText ?? ''),
  ]
    .filter((text) => text.trim())
    .map((text) => fillStory(text, fallback))
    .join(' · ');
}

function ChapterFields({
  chapter,
  sceneLocked,
  values,
  errorAt,
  onChange,
}: {
  chapter: StoryChapter;
  sceneLocked: boolean;
  values: StoryValues;
  errorAt: (field: string) => string | undefined;
  onChange: (chapter: StoryChapter) => void;
}) {
  const sceneDescriptionId = useId();
  const { scene, title, line, link } = chapter;
  const sceneDescription = STORY_SCENES.find(({ key }) => key === scene)?.description;
  const preview = previewChapter(chapter, values);
  function update(patch: Partial<StoryChapter>) {
    onChange({ ...chapter, ...patch });
  }
  const linkTypeError = errorAt('link.type');

  return (
    <>
      <div className="studio-lab-story-fields">
        <div>
          <label>
            Scene
            <select
              value={scene}
              disabled={sceneLocked}
              aria-describedby={sceneDescriptionId}
              aria-invalid={!!errorAt('scene')}
              onChange={(e) => update({ scene: e.target.value as StoryChapter['scene'] })}
            >
              {STORY_SCENES.filter(({ key }) => key !== 'name' || scene === 'name').map(({ key, label }) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <small id={sceneDescriptionId}>{sceneDescription}</small>
          </label>
          <FieldError message={errorAt('scene')} />
        </div>
        <label>
          Title
          <input
            value={title}
            maxLength={90}
            placeholder={scene === 'name' ? 'Profile name' : undefined}
            aria-invalid={!!errorAt('title')}
            onChange={(e) => update({ title: e.target.value })}
          />
          <FieldError message={errorAt('title')} />
        </label>
        <label>
          Line
          <input
            value={line}
            maxLength={160}
            aria-invalid={!!errorAt('line')}
            onChange={(e) => update({ line: e.target.value })}
          />
          <FieldError message={errorAt('line')} />
        </label>
        <label>
          Link type
          <select
            value={link.type}
            aria-invalid={!!linkTypeError}
            onChange={(e) => update({ link: changeLinkType(link, e.target.value as StoryLink['type']) })}
          >
            {Object.entries(linkTypes).map(([type, label]) => (
              <option key={type} value={type}>
                {label}
              </option>
            ))}
          </select>
          <FieldError message={linkTypeError} />
        </label>
        {'label' in link && (
          <label>
            Link label
            <input
              value={link.label}
              maxLength={60}
              aria-invalid={!!errorAt('link.label')}
              onChange={(e) => update({ link: { ...link, label: e.target.value } })}
            />
            <FieldError message={errorAt('link.label')} />
          </label>
        )}
        {link.type === 'url' && (
          <label>
            URL
            <input
              value={link.url}
              inputMode="url"
              placeholder="https://"
              aria-invalid={!!errorAt('link.url')}
              onChange={(e) => update({ link: { ...link, url: e.target.value } })}
            />
            <FieldError message={errorAt('link.url')} />
          </label>
        )}
      </div>
      <p className="studio-muted studio-lab-story-preview">
        Preview{preview ? ` — ${preview}` : ' is empty'}
      </p>
    </>
  );
}

export function LabStoryField({
  story,
  values,
  disabled,
  errors,
  onChange,
}: {
  story: StoryChapter[];
  values: StoryValues;
  disabled: boolean;
  errors: Record<string, string>;
  onChange: (story: StoryChapter[]) => void;
}) {
  const contactCount = story.filter(({ scene }) => scene === 'contact').length;

  function addChapter() {
    const index = story.findIndex(({ scene }) => scene === 'face' || scene === 'contact');
    const next = [...story];
    next.splice(index === -1 ? next.length : index, 0, startingChapter(story));
    onChange(next);
  }

  return (
    <fieldset className="studio-fieldset" disabled={disabled}>
      <legend>Story</legend>
      <p className="studio-muted">
        Use {'{name}, {projects}, {role}, and {company}'} in titles, lines, and link labels. The current role
        comes from Experience on the main site.
      </p>
      <FieldError message={errors['lab.story']} />
      <ol className="studio-subsection studio-lab-story" role="list">
        {story.map((chapter, index) => {
          const number = String(index + 1).padStart(2, '0');
          const nameChapter = chapter.scene === 'name';
          const lastContact = chapter.scene === 'contact' && contactCount === 1;
          const errorAt = (field: string) => fieldError(errors, `lab.story[${index}].${field}`);
          return (
            <li key={chapter.id}>
              <fieldset className="studio-row-card">
                <legend>Chapter {number}</legend>
                <div className="studio-lab-story-actions">
                  <OrderButtons
                    label={`chapter ${number}`}
                    index={index}
                    count={story.length}
                    firstIndex={1}
                    onMove={(by) => onChange(moveItem(story, index, by))}
                  />
                  <button
                    type="button"
                    className="button outline"
                    aria-label={`Remove chapter ${number}`}
                    disabled={nameChapter || lastContact || story.length <= 3}
                    onClick={() => onChange(story.filter(({ id }) => id !== chapter.id))}
                  >
                    Remove
                  </button>
                </div>
                <FieldError message={errorAt('id')} />
                <ChapterFields
                  chapter={chapter}
                  sceneLocked={nameChapter || lastContact}
                  values={values}
                  errorAt={errorAt}
                  onChange={(updated) => onChange(story.map((item) => (item === chapter ? updated : item)))}
                />
              </fieldset>
            </li>
          );
        })}
      </ol>
      <div className="studio-actions">
        <button type="button" className="button outline" disabled={story.length >= 16} onClick={addChapter}>
          Add chapter
        </button>
        <button
          type="button"
          className="button outline"
          onClick={() => {
            if (window.confirm('Replace all chapters with the starting story?')) onChange(STARTING_STORY);
          }}
        >
          Reset to the starting story
        </button>
      </div>
    </fieldset>
  );
}
