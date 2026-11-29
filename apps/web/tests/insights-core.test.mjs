import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  allowEvent,
  checkContact,
  cleanPath,
  cleanTarget,
  deviceOf,
  isBot,
  referrerHost,
  visitorId,
} from '../src/server/analytics-core.ts';
import { cleanAnswer } from '../src/server/ask-core.ts';

test('visitor ids are anonymous and change every day', () => {
  const day1 = new Date('2026-11-27T10:00:00Z'),
    day1later = new Date('2026-11-27T23:00:00Z'),
    day2 = new Date('2026-11-28T01:00:00Z');
  const a = visitorId('s', '1.2.3.4', 'UA', day1);
  assert.equal(a, visitorId('s', '1.2.3.4', 'UA', day1later));
  assert.notEqual(a, visitorId('s', '1.2.3.4', 'UA', day2));
  assert.notEqual(a, visitorId('s', '1.2.3.5', 'UA', day1));
  assert.ok(!a.includes('1.2.3.4') && a.length === 32);
});

test('bots and devices are recognised', () => {
  assert.equal(isBot('Mozilla/5.0 (compatible; Googlebot/2.1)'), true);
  assert.equal(isBot('Mozilla/5.0 HeadlessChrome/120'), true);
  assert.equal(isBot(''), true);
  assert.equal(isBot('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131 Safari/537.36'), false);
  assert.equal(deviceOf('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile'), 'mobile');
  assert.equal(deviceOf('Mozilla/5.0 (iPad; CPU OS 17_0)'), 'tablet');
  assert.equal(deviceOf('Mozilla/5.0 (Windows NT 10.0)'), 'desktop');
});

test('only safe, minimal data is kept', () => {
  assert.equal(referrerHost('https://www.linkedin.com/in/someone?trk=abc', 'portfolio.dev'), 'linkedin.com');
  assert.equal(referrerHost('https://portfolio.dev/projects', 'portfolio.dev'), '');
  assert.equal(referrerHost('not a url', 'portfolio.dev'), '');
  assert.equal(cleanPath('/projects/sample-app?utm=x#top'), '/projects/sample-app');
  assert.equal(cleanPath('https://evil.test/'), '');
  assert.equal(cleanPath('/<script>'), '');
  assert.equal(
    cleanTarget('outbound', 'https://github.com/me/repo?token=secret#x'),
    'https://github.com/me/repo',
  );
  assert.equal(cleanTarget('outbound', 'mailto:someone@example.com'), 'mailto:');
  assert.equal(cleanTarget('outbound', 'javascript:alert(1)'), '');
  assert.equal(cleanTarget('ask', '  What   did he build? ').length, 'What did he build?'.length);
});

test('Lab events record only a known action and a slug', () => {
  assert.equal(cleanTarget('lab', 'section:experience'), 'section:experience');
  assert.equal(cleanTarget('lab', 'open:air-stay'), 'open:air-stay');
  assert.equal(cleanTarget('lab', 'enter:sound'), 'enter:sound');
  assert.equal(cleanTarget('lab', 'scroll:hero'), '');
  assert.equal(cleanTarget('lab', 'open:<script>'), '');
  assert.equal(cleanTarget('lab', 'open:' + 'a'.repeat(81)), '');
});

test('event limiter allows a burst, then refuses until the window passes', () => {
  const hits = new Map();
  for (let i = 0; i < 3; i++) assert.equal(allowEvent(hits, 'v', 1000 + i, 3, 60_000), true);
  assert.equal(allowEvent(hits, 'v', 2000, 3, 60_000), false);
  assert.equal(allowEvent(hits, 'other', 2000, 3, 60_000), true);
  assert.equal(allowEvent(hits, 'v', 1000 + 60_001, 3, 60_000), true);
});

test('contact form: spam is detected quietly, people get clear errors', () => {
  const good = {
    name: ' Asha  Rao ',
    email: 'asha@company.com',
    company: '',
    message: 'We have a backend role open.',
    elapsed: 8000,
  };
  assert.deepEqual(checkContact({ ...good, website: 'http://spam.test' }), { spam: true });
  assert.deepEqual(checkContact({ ...good, elapsed: 900 }), { spam: true });
  assert.deepEqual(checkContact({ ...good, elapsed: undefined }), { spam: true });
  const ok = checkContact(good);
  assert.equal(ok.spam, false);
  assert.deepEqual(ok.errors, {});
  assert.deepEqual(ok.value, {
    name: 'Asha Rao',
    email: 'asha@company.com',
    company: null,
    message: 'We have a backend role open.',
  });
  const bad = checkContact({ name: '', email: 'nope', message: 'hi', elapsed: 8000 });
  assert.deepEqual(Object.keys(bad.errors).sort(), ['email', 'message', 'name']);
  // Pressing Send at once on an empty form is a person, not a bot: they get the errors.
  const quickEmpty = checkContact({ name: '', email: '', message: '', elapsed: 300 });
  assert.equal(quickEmpty.spam, false);
  assert.deepEqual(Object.keys(quickEmpty.errors).sort(), ['email', 'message', 'name']);
  const links = checkContact({ ...good, message: 'see https://a.io https://b.io https://c.io https://d.io' });
  assert.match(links.errors.message, /at most 3 links/);
});

test('ask answers carry at most three clean follow-up questions', () => {
  const a = cleanAnswer(
    {
      answered: true,
      answer: 'He built Sample App.',
      sources: [],
      followUps: [
        'How does Sample App scale?',
        'how does sample app scale?',
        'Hi',
        'What stack does GeoSAR use?',
        'Where does he work now?',
        'One more question here?',
      ],
    },
    new Set(),
  );
  assert.deepEqual(a.followUps, [
    'How does Sample App scale?',
    'What stack does GeoSAR use?',
    'Where does he work now?',
  ]);
  assert.deepEqual(cleanAnswer({ answered: true, answer: 'x', sources: [] }, new Set()).followUps, []);
});
