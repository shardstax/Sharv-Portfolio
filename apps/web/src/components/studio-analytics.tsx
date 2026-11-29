'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type Row = { label: string; count: number; visitors: number };
type Summary = {
  range: number;
  totals: {
    visitors: number;
    pageviews: number;
    resume: number;
    ask: number;
    contact: number;
    outbound: number;
  };
  previous: { visitors: number; pageviews: number };
  daily: { day: string; pageviews: number; visitors: number }[];
  pages: Row[];
  projects: Row[];
  referrers: Row[];
  devices: Row[];
  links: Row[];
  lab: { visitors: number; actions: Row[] };
  questions: { question: string; at: string }[];
};

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: '1 year' },
];
const fmt = new Intl.NumberFormat();
const CHAPTER_ORDER = ['hero', 'experience', 'skills', 'work', 'contact', 'portrait'];
const LAB_CHAPTERS: Record<string, string> = {
  hero: 'Name',
  experience: 'Experience',
  skills: 'Skills',
  work: 'Selected work',
  contact: 'Contact',
  portrait: 'Principle (finale)',
};

function change(now: number, before: number) {
  if (!before) return now ? { text: 'new', cls: 'up' } : null;
  const pct = Math.round(((now - before) / before) * 100);
  return { text: `${pct > 0 ? '+' : ''}${pct}% vs previous`, cls: pct > 0 ? 'up' : pct < 0 ? 'down' : '' };
}

function Chart({ daily }: { daily: Summary['daily'] }) {
  const w = 720,
    h = 160,
    pad = 18;
  const max = Math.max(1, ...daily.map((d) => d.pageviews));
  const step = (w - pad) / Math.max(1, daily.length);
  const bar = Math.max(1, Math.min(18, step * 0.7));
  const y = (v: number) => h - pad - (v / max) * (h - pad * 2);
  const label = (day: string) =>
    new Date(day + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const ticks = daily.length > 1 ? [0, Math.floor((daily.length - 1) / 2), daily.length - 1] : [0];
  return (
    <>
      <svg
        className="studio-chart"
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Page views and visitors per day"
      >
        <line x1={pad} x2={w} y1={h - pad} y2={h - pad} stroke="var(--border)" />
        {daily.map((d, i) => {
          const x = pad + i * step + (step - bar) / 2;
          return (
            <g key={d.day}>
              <title>{`${label(d.day)}: ${d.visitors} visitors, ${d.pageviews} page views`}</title>
              <rect
                x={x}
                y={y(d.pageviews)}
                width={bar}
                height={h - pad - y(d.pageviews)}
                rx="2"
                fill="color-mix(in srgb, var(--accent) 35%, transparent)"
              />
              <rect
                x={x}
                y={y(d.visitors)}
                width={bar}
                height={h - pad - y(d.visitors)}
                rx="2"
                fill="var(--accent)"
              />
            </g>
          );
        })}
        <text x={pad} y={12} fill="var(--muted)" fontSize="11">
          {fmt.format(max)}
        </text>
      </svg>
      <div className="studio-chart-legend">
        <span>
          <i style={{ background: 'var(--accent)' }} />
          Visitors
        </span>
        <span>
          <i style={{ background: 'color-mix(in srgb, var(--accent) 35%, transparent)' }} />
          Page views
        </span>
        <span style={{ marginLeft: 'auto' }}>
          {ticks
            .map((i) => label(daily[i].day))
            .filter((v, i, a) => a.indexOf(v) === i)
            .join('  ·  ')}
        </span>
      </div>
    </>
  );
}

function Table({
  title,
  rows,
  empty,
  name = 'Page',
  show = (r: Row) => r.label,
  visitors = true,
  unit = visitors ? 'Views' : 'Count',
}: {
  title: string;
  rows: Row[];
  empty: string;
  name?: string;
  show?: (r: Row) => React.ReactNode;
  visitors?: boolean;
  unit?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="studio-panel">
      <h2>{title}</h2>
      {!rows.length ? (
        <p className="studio-muted">{empty}</p>
      ) : (
        <table className="studio-table">
          <thead>
            <tr>
              <th>{name}</th>
              {visitors && <th className="num">Visitors</th>}
              <th className="num">{unit}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td className="cell-text">
                  <span className="studio-bar">
                    <i style={{ width: `${(r.count / max) * 100}%` }} />
                    <span>{show(r)}</span>
                  </span>
                </td>
                {visitors && <td className="num">{fmt.format(r.visitors)}</td>}
                <td className="num">{fmt.format(r.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function StudioAnalytics() {
  const router = useRouter();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Summary | null>(null);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    fetch(`/api/v1/admin/analytics?days=${days}`, { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 401) {
          router.replace('/studio/login');
          return;
        }
        if (!r.ok) throw new Error();
        const d = (await r.json()) as Summary;
        if (live) {
          setData(d);
          setError('');
        }
      })
      .catch(() => live && setError('Could not load analytics. Try again.'));
    return () => {
      live = false;
    };
  }, [days, router]);

  useEffect(() => {
    fetch('/api/v1/public/projects', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((list: { slug: string; title: string }[]) =>
        setTitles(Object.fromEntries(list.map((p) => [p.slug, p.title]))),
      )
      .catch(() => {});
  }, []);

  const t = data?.totals;
  const stats = t
    ? [
        { label: 'Visitors', value: t.visitors, sub: change(t.visitors, data.previous.visitors) },
        { label: 'Page views', value: t.pageviews, sub: change(t.pageviews, data.previous.pageviews) },
        { label: 'Resume opened', value: t.resume, sub: null },
        { label: 'AI questions', value: t.ask, sub: null },
        { label: 'Messages', value: t.contact, sub: null },
        { label: 'Link clicks', value: t.outbound, sub: null },
        { label: 'Lab visitors', value: data.lab.visitors, sub: null },
      ]
    : [];
  const pageName = (path: string) =>
    path === '/'
      ? 'Home'
      : path.startsWith('/projects/')
        ? (titles[path.slice(10)] ?? path)
        : path === '/projects'
          ? 'All projects'
          : path;
  const labActions = data?.lab.actions ?? [];
  const reached = labActions
    .filter((r) => r.label.startsWith('section:'))
    .map((r) => ({ ...r, label: r.label.slice('section:'.length) }))
    // Chapters read in story order, so the table shows how far visitors got.
    .sort((a, b) => CHAPTER_ORDER.indexOf(a.label) - CHAPTER_ORDER.indexOf(b.label));
  const moments = labActions.filter((r) => !r.label.startsWith('section:'));
  const labMomentName = (label: string) => {
    const [action, detail] = label.split(':');
    if (action === 'open') return `Opened ${titles[detail] ?? detail}`;
    if (action === 'scatter') return 'Held the portrait to scatter it';
    if (detail === 'sound') return 'Entered with sound';
    if (detail === 'quiet') return 'Entered quietly';
    return 'Entered straight away (returning visitor)';
  };
  const linkName = (url: string) =>
    url === 'mailto:' ? 'Email (mailto)' : url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

  return (
    <div className="studio-wrap studio-wide">
      <header className="studio-top">
        <div>
          <h1>Analytics</h1>
          <p className="studio-muted">
            Who visits and what they look at. No cookies, no personal data; your own visits while signed in
            are not counted.
          </p>
        </div>
      </header>
      <div className="studio-toolbar">
        <div className="studio-seg" role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button
              key={r.days}
              type="button"
              aria-pressed={days === r.days}
              onClick={() => {
                setError('');
                setDays(r.days);
              }}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      {error && (
        <p className="studio-error" role="alert">
          {error}
        </p>
      )}
      {!data && !error && (
        <p className="studio-muted" role="status">
          Loading…
        </p>
      )}
      {data && (
        <>
          <dl className="studio-stats">
            {stats.map((s) => (
              <div className="studio-stat" key={s.label}>
                <dt>{s.label}</dt>
                <dd>
                  {fmt.format(s.value)}
                  {s.sub && <small className={s.sub.cls}>{s.sub.text}</small>}
                </dd>
              </div>
            ))}
          </dl>
          <section className="studio-panel" style={{ marginBottom: 12 }}>
            <h2>Daily traffic</h2>
            {data.totals.pageviews ? (
              <Chart daily={data.daily} />
            ) : (
              <p className="studio-muted">No visits in this period yet. Share your link and check back.</p>
            )}
          </section>
          <div className="studio-panels">
            <Table
              title="Top pages"
              rows={data.pages}
              empty="No page views yet."
              show={(r) => pageName(r.label)}
            />
            <Table
              title="Projects opened"
              name="Project"
              rows={data.projects}
              empty="No case studies opened yet."
              show={(r) => titles[r.label] ?? r.label}
            />
            <Table
              title="Where visitors came from"
              name="Source"
              rows={data.referrers}
              empty="No referrers yet. Direct visits (typed links, bookmarks, apps) are not listed."
            />
            <Table
              title="Links clicked"
              name="Link"
              rows={data.links}
              empty="No outside links clicked yet."
              show={(r) => linkName(r.label)}
            />
            <Table
              title="Lab: how far visitors got"
              name="Chapter"
              rows={reached}
              empty="Nobody has stepped inside the Lab yet."
              show={(r) => LAB_CHAPTERS[r.label] ?? r.label}
            />
            <Table
              title="Lab: what visitors did"
              name="Moment"
              rows={moments}
              unit="Times"
              empty="No projects opened or portraits scattered yet."
              show={(r) => labMomentName(r.label)}
            />
            <Table
              title="Devices"
              name="Device"
              rows={data.devices}
              empty="No visits yet."
              visitors={false}
              show={(r) => r.label.charAt(0).toUpperCase() + r.label.slice(1)}
            />
            <section className="studio-panel">
              <h2>Recent AI questions</h2>
              {!data.questions.length ? (
                <p className="studio-muted">No questions asked yet.</p>
              ) : (
                <table className="studio-table">
                  <tbody>
                    {data.questions.map((q, i) => (
                      <tr key={i}>
                        <td className="cell-text">{q.question}</td>
                        <td className="num" style={{ color: 'var(--muted)' }}>
                          {new Date(q.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
