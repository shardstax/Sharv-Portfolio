import Link from 'next/link';
import {getFeaturedProjects} from '@/lib/content';
import {Nav} from '@/components/nav';
import {ProjectCard} from '@/components/shared';
export default async function Projects(){const projects=await getFeaturedProjects();return <><Nav/><main className="container listing"><p className="eyebrow">/ &nbsp; Projects</p><div className="listing-heading"><h1>Selected Work<span>.</span></h1><p>A closer look at the projects I’ve built — real problems, practical solutions, and the engineering behind them.</p></div>{projects.length?<div className="project-stack">{projects.map((p,i)=><ProjectCard key={p.slug} project={p} index={i}/>)}</div>:<p>Project content is not configured.</p>}<Link href="/" className="text-link back-home">← Back home</Link></main></>}