import { SkillsEditor } from '@/components/skills-editor';

export default function SkillsStudio() {
  return (
    <main className="studio-shell">
      <div className="studio-wrap studio-wide">
        <header className="studio-top">
          <div>
            <h1>
              Skills<span>.</span>
            </h1>
            <p className="studio-muted">
              Create categories and add skills here once. Experience and projects then pick from this list.
            </p>
          </div>
        </header>
        <SkillsEditor />
      </div>
    </main>
  );
}
