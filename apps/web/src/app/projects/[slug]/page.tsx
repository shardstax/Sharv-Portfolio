import {navigation,monogram} from '@/lib/navigation';
import {getPublicPortfolioData} from '@/lib/content';
import Image from 'next/image';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getProjectBySlug} from '@/lib/content';
import {Nav} from '@/components/nav';
import {ProjectArt} from '@/components/shared';
export async function generateMetadata({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const p=await getProjectBySlug(slug);if(!p)return {};const data=await getPublicPortfolioData();return {title:p.title,description:p.summary,openGraph:{title:p.title,description:p.summary,...(data?.config.canonicalOrigin&&p.coverMediaId?{images:[{url:'/api/v1/public/media/'+p.coverMediaId,alt:p.coverAlt||p.title}]}:{})},twitter:{card:p.coverMediaId?'summary_large_image':'summary',title:p.title,description:p.summary},...(data?.config.canonicalOrigin?{alternates:{canonical:'/projects/'+p.slug}}:{})};}
export default async function Project({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const p=await getProjectBySlug(slug);if(!p)notFound();const data=await getPublicPortfolioData();const allProjects=data?.projects??[];const currentIndex=allProjects.findIndex(item=>item.slug===p.slug);const nextProject=allProjects.length>1&&currentIndex>=0?allProjects[(currentIndex+1)%allProjects.length]:null;
 return <><Nav items={navigation(data)} initials={data?monogram(data.profile.name):undefined}/><main className="container case-study case-editorial">
 <Link href="/projects" className="case-back">&#8592; All projects</Link>
 <header className="case-header"><div className="case-intro"><p className="eyebrow">/ &nbsp; Project case study</p><h1>{p.title}<span>.</span></h1><p>{p.summary}</p>{p.sourceUrl&&<a className="text-link case-source" href={p.sourceUrl} target="_blank" rel="noreferrer">View source &#8599;</a>}</div><div className="case-cover"><ProjectArt kind={p.art} mediaId={p.coverMediaId} alt={p.coverAlt}/></div></header>
 <div className="case-meta"><span className="eyebrow">Built with</span><div className="chips">{p.tags.map(t=><span className="chip" key={t}>{t}</span>)}</div></div>
 <div className="case-body"><aside className="case-sidebar"><p className="eyebrow">/ &nbsp; On this page</p><nav aria-label="Case study sections">{p.sections.map((section,i)=><a key={i} href={'#case-section-'+i}><span>{String(i+1).padStart(2,'0')}</span>{section.heading}</a>)}</nav></aside><div className="case-articles">{p.sections.map((section,i)=><section id={'case-section-'+i} className="case-chapter" key={i}><div className="chapter-heading"><span className="chapter-index">{String(i+1).padStart(2,'0')}</span><div><p className="case-section-number">ENGINEERING NOTES / {String(i+1).padStart(2,'0')}</p><h2>{section.heading}</h2></div></div><div className="chapter-content">{section.body.split(/\n\s*\n/).filter(Boolean).map((paragraph,n)=><p key={n}>{paragraph}</p>)}</div></section>)}</div></div>
 {!!p.gallery?.length&&<section className="case-gallery"><h2>Gallery</h2><div>{p.gallery.map(image=><figure key={image.id}><Image src={'/api/v1/public/media/'+image.id} alt={image.alt} width={1200} height={800} sizes="(max-width:650px) 100vw, 600px" unoptimized/><figcaption>{image.alt}</figcaption></figure>)}</div></section>}
 <div className="case-end">{nextProject&&<div><p className="eyebrow">Next project</p><Link className="case-next-link" href={"/projects/"+nextProject.slug}>{nextProject.title} <span>&#8599;</span></Link><p className="case-next-summary">{nextProject.summary}</p></div>}</div></main></>}
