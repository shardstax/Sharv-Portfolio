import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  currentRole,
  fillStory,
  roleLinkLabel,
  STARTING_STORY,
  STORY_SCENES,
} from '../src/components/lab/story.ts';

test('the scene library covers the starting story and includes doors, lanes, and planets', () => {
  assert.deepEqual(
    STORY_SCENES.map(({ key }) => key),
    [
      'name',
      'puzzle',
      'button',
      'system',
      'ledger',
      'doors',
      'lanes',
      'planets',
      'lights',
      'face',
      'contact',
    ],
  );
  assert.deepEqual(
    STARTING_STORY.map(({ id, scene }) => [id, scene]),
    [
      ['name', 'name'],
      ['spark', 'puzzle'],
      ['button', 'button'],
      ['behind', 'system'],
      ['right', 'ledger'],
      ['doors', 'doors'],
      ['scale', 'lanes'],
      ['own', 'planets'],
      ['next', 'lights'],
      ['life', 'face'],
      ['hello', 'contact'],
    ],
  );
  assert.equal(STARTING_STORY[0].title, '');
  assert.deepEqual(STARTING_STORY[4].link, { type: 'role' });
  assert.equal(STARTING_STORY[7].line, '{projects} projects, still shipping.');
});

test('the current role comes from the first matching experience period', () => {
  const previous = { title: 'Intern', organization: 'Example team', period: '2019–2020' };
  const ongoing = { title: 'Engineer', organization: 'Example company' };
  const later = { title: 'Advisor', organization: 'Another team', period: 'Now' };
  for (const period of ['2020–Present', 'CURRENT', '2020–now']) {
    const current = currentRole([previous, { ...ongoing, period }, later]);
    assert.deepEqual(current, { role: 'Engineer', company: 'Example company' });
    assert.equal(roleLinkLabel(current), 'Now: Engineer at Example company');
  }
  assert.equal(currentRole([previous]), null);
  assert.equal(currentRole([]), null);
  assert.equal(roleLinkLabel(null), null);
});

test('story tokens replace each occurrence and support a zero project count', () => {
  assert.equal(
    fillStory('{name} is {role} at {company}. {name} has {projects} projects.', {
      name: 'Taylor',
      role: 'an engineer',
      company: 'Example company',
      projects: 0,
    }),
    'Taylor is an engineer at Example company. Taylor has 0 projects.',
  );
  assert.equal(fillStory('Fixed text.', {}), 'Fixed text.');
  assert.equal(fillStory('{name} has {projects} projects', { name: 'Taylor' }), null);
  assert.equal(fillStory('{role} at {company}', { role: 'Engineer', company: null }), null);
  assert.equal(fillStory('{role}', { role: '' }), null);
  assert.equal(fillStory('{name}', { name: '{role}' }), '{role}');
});
