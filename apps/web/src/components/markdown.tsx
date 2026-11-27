import ReactMarkdown from 'react-markdown';

const INLINE = ['p', 'strong', 'em', 'code', 'a', 'br'];
const BLOCK = [...INLINE, 'ul', 'ol', 'li', 'blockquote', 'h3', 'h4'];

/** Renders author-written Markdown safely: no raw HTML, a small set of elements, links open in a new tab. */
export function Markdown({ children, inline = false }: { children: string; inline?: boolean }) {
  return (
    <ReactMarkdown
      skipHtml
      allowedElements={inline ? INLINE : BLOCK}
      unwrapDisallowed
      components={{
        p: ({ children: c }) => (inline ? <>{c}</> : <p>{c}</p>),
        a: ({ href, children: c }) => (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {c}
          </a>
        ),
      }}
    >
      {children}
    </ReactMarkdown>
  );
}
