import { Download, FileText } from './icons';

/**
 * Resume as one labelled control: the main part opens the PDF in a new tab to read,
 * the attached arrow saves it (as "First-Last-Resume.pdf").
 */
export function ResumeButton({ href }: { href: string }) {
  return (
    <span className="pf-split">
      <a className="pf-btn" href={href} target="_blank" rel="noreferrer" title="Open my resume (PDF)">
        <FileText size={16} /> Resume
      </a>
      <a
        className="pf-btn pf-split-dl"
        href={href + '?download=1'}
        aria-label="Download resume as PDF"
        title="Download PDF"
      >
        <Download size={16} />
      </a>
    </span>
  );
}
