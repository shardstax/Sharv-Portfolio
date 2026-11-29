/** The opening chapter: the name, drawn by the particles, with the chapter's line under it. */
export function NameChapter({
  name,
  line,
  scrollHint,
}: {
  name: string;
  line: string | null;
  scrollHint: string | null;
}) {
  return (
    <div className="lab-stage lab-hero-stage">
      <h1 className="lab-name">{name.toUpperCase()}</h1>
      {line && (
        <div className="lab-hero-copy">
          <p className="lab-label">{line}</p>
        </div>
      )}
      {scrollHint && (
        <div className="lab-scroll">
          <i aria-hidden="true" />
          {scrollHint}
        </div>
      )}
    </div>
  );
}
