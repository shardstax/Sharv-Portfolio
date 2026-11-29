import { Markdown } from '@/components/markdown';
import type { ExperienceEntry } from '@/lib/types';

export function RoleDrawer({ role }: { role: ExperienceEntry }) {
  return (
    <div className="lab-drawer-role">
      <p className="lab-drawer-role-title">{role.title}</p>
      <p className="lab-drawer-meta">{[role.period, role.location].filter(Boolean).join(' · ')}</p>
      {role.summary && <p>{role.summary}</p>}
      {role.achievements.length > 0 && (
        <ul className="lab-drawer-points">
          {role.achievements.map((point, i) => (
            <li key={i}>
              <Markdown inline>{point}</Markdown>
            </li>
          ))}
        </ul>
      )}
      {role.details && (
        <div className="lab-drawer-prose">
          <Markdown>{role.details}</Markdown>
        </div>
      )}
    </div>
  );
}
