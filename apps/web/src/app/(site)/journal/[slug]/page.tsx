import Image from 'next/image';
import { navigation, monogram } from '@/lib/navigation';
import { getPublicPortfolioData } from '@/lib/content';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import { getArticleBySlug } from '@/lib/content';
import { Nav } from '@/components/nav';
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) return {};
  const data = await getPublicPortfolioData();
  return {
    title: article.title,
    description: article.excerpt,
    openGraph: {
      title: article.title,
      description: article.excerpt,
      ...(data?.config.canonicalOrigin && article.coverMediaId
        ? {
            images: [
              { url: '/api/v1/public/media/' + article.coverMediaId, alt: article.coverAlt || article.title },
            ],
          }
        : {}),
    },
    twitter: {
      card: article.coverMediaId ? 'summary_large_image' : 'summary',
      title: article.title,
      description: article.excerpt,
    },
    ...(data?.config.canonicalOrigin ? { alternates: { canonical: '/journal/' + article.slug } } : {}),
  };
}
export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) notFound();
  const data = await getPublicPortfolioData();
  return (
    <>
      <Nav items={navigation(data)} initials={data ? monogram(data.profile.name) : undefined} />
      <main className="container article-page">
        <Link href="/journal" className="text-link">
          &#8592; All articles
        </Link>
        <header>
          <p className="eyebrow">/ &nbsp; {article.category}</p>
          <h1>
            {article.title}
            <span>.</span>
          </h1>
          <p>{article.excerpt}</p>
          <div className="chips">
            {article.tags.map((tag) => (
              <span className="chip" key={tag}>
                {tag}
              </span>
            ))}
          </div>
        </header>
        {article.coverMediaId && (
          <div className="article-cover">
            <Image
              src={'/api/v1/public/media/' + article.coverMediaId}
              alt={article.coverAlt || 'Article cover'}
              fill
              sizes="(max-width:650px) 100vw, 900px"
              unoptimized
            />
          </div>
        )}
        <article className="article-prose">
          <ReactMarkdown skipHtml>{article.bodyMarkdown}</ReactMarkdown>
        </article>
      </main>
    </>
  );
}
