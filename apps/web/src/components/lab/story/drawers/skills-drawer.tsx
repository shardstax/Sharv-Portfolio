import type { SkillCategory } from '@/lib/types';

export function SkillsDrawer({ skills }: { skills: SkillCategory[] }) {
  return (
    <div className="lab-drawer-groups">
      {skills
        .filter((category) => category.skills.length)
        .map((category) => (
          <section key={category.name}>
            <h3>{category.name}</h3>
            {category.description && <p className="lab-drawer-muted">{category.description}</p>}
            <ul className="lab-drawer-list">
              {category.skills.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
