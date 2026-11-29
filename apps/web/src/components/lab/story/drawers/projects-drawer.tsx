import { LabGitHubPulse } from '../../sections/github-pulse';
import { WorkLinks } from '../../sections/work-links';
import type { LabWork } from '../../work';

export function ProjectsDrawer({ works }: { works: LabWork[] }) {
  return (
    <>
      <LabGitHubPulse />
      <ol className="lab-drawer-projects">
        {works.map((work) => (
          <li key={work.slug}>
            <article>
              <h3>{work.title}</h3>
              {work.summary && <p>{work.summary}</p>}
              {work.tags.length > 0 && (
                <ul className="lab-chips" aria-label="Technologies">
                  {work.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              )}
              <WorkLinks work={work} />
            </article>
          </li>
        ))}
      </ol>
    </>
  );
}
