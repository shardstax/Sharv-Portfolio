import {navigation,monogram} from '@/lib/navigation';
import Link from 'next/link';
import {getPublicPortfolioData} from '@/lib/content';
import {Nav} from '@/components/nav';
import {ProjectCard} from '@/components/shared';
export async function generateMetadata(){const data=await getPublicPortfolioData();return {title:'Selected Work',...(data?.config.canonicalOrigin?{alternates:{canonical:'/projects'}}:{})}}
export default async function Projects(){const data=await getPublicPortfolioData();const projects=data?.projects??[];return <><Nav items={navigation(data)} initials={data?monogram(data.profile.name):undefined}/><main className="container listing"><p className="eyebrow">/ &nbsp; Projects</p><div className="listing-heading"><h1>Selected Work<span>.</span></h1><p>A closer look at the projects I’ve built — real problems, practical solutions, and the engineering behind them.</p></div>{projects.length?<div className="project-stack">{projects.map((p,i)=><ProjectCard key={p.slug} project={p} index={i}/>)}</div>:<p>Project content is not configured.</p>}<Link href="/" className="text-link back-home">← Back home</Link></main></>}