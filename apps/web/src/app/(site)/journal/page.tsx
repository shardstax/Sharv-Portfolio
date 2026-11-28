import Image from 'next/image';
import { navigation, monogram } from '@/lib/navigation';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPublicPortfolioData, getJournalPage } from '@/lib/content';
import { Nav } from '@/components/nav';
export async function generateMetadata() {
  const data = await getPublicPortfolioData();
  return {
    title: 'Engineering Journal',
    ...(data?.config.canonicalOrigin ? { alternates: { canonical: '/journal' } } : {}),
  };
}
export default async function Journal({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const params = await searchParams;
  const page = Number(params.page ?? '0');
  if (!Number.isInteger(page) || page < 0 || page > 100000) notFound();
  const [data, result] = await Promise.all([getPublicPortfolioData(), getJournalPage(page)]);
  if (!data || !result?.items.length) notFound();
  const articles = result.items;
  return (
    <>
      <Nav items={navigation(data)} initials={monogram(data.profile.name)} />
      <main className="container listing">
        <p className="eyebrow">/ &nbsp; Engineering journal</p>
        <div className="listing-heading">
          <h1>
            Notes from
            <br />
            the backend<span>.</span>
          </h1>
          <p>Ideas, learnings, and real-world engineering notes.</p>
        </div>
        <div className="journal-list">
          {articles.map((article) => (
            <Link className="journal-row" href={'/journal/' + article.slug} key={article.slug}>
              {article.coverMediaId && (
                <span className="journal-thumb">
                  <Image
                    src={'/api/v1/public/media/' + article.coverMediaId}
                    alt={article.coverAlt || 'Article cover'}
                    fill
                    sizes="120px"
                    unoptimized
                  />
                </span>
              )}
              <div>
                <p className="eyebrow">{article.category}</p>
                <h2>{article.title}</h2>
                <p>{article.excerpt}</p>
              </div>
              <span aria-hidden="true">&#8599;</span>
            </Link>
          ))}
        </div>
        <div className="journal-pagination">
          {page > 0 && (
            <Link className="text-link" href={'/journal?page=' + (page - 1)}>
              Previous
            </Link>
          )}
          {result.hasMore && (
            <Link className="text-link" href={'/journal?page=' + (page + 1)}>
              Next
            </Link>
          )}
        </div>
      </main>
    </>
  );
}
