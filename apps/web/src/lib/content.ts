import type { PortfolioData, ProjectDetail, ConstellationGraph } from './types';
// The repository boundary intentionally returns no fixture content outside development.
export async function getPublicPortfolioData():Promise<PortfolioData|null> { if (process.env.NODE_ENV !== 'development') return null; return (await import('@/dev/preview-content')).previewContent; }
export async function getFeaturedProjects():Promise<ProjectDetail[]> { return (await getPublicPortfolioData())?.projects ?? []; }
export async function getProjectBySlug(slug:string):Promise<ProjectDetail|undefined> { return (await getFeaturedProjects()).find(p=>p.slug===slug); }
export async function getConstellationGraph():Promise<ConstellationGraph|null> { return (await getPublicPortfolioData())?.graph ?? null; }