import type {PortfolioData,ProjectDetail,ConstellationGraph,Profile,ExperienceEntry,SkillCategory,EducationEntry,SiteConfig,ArticleSummary,ArticleDetail} from './types';
type PublishedProfile=Profile & {email:string;github:string|null;linkedin:string|null};
type JournalPage={items:ArticleSummary[];hasMore:boolean};
type Sections={experience:ExperienceEntry[];skills:SkillCategory[];education:EducationEntry[]};
const origin=()=>process.env.API_INTERNAL_URL||'http://localhost:8080';
async function read<T>(path:string):Promise<T|null>{try{const r=await fetch(`${origin()}/api/v1/public/${path}`,{cache:'no-store',signal:AbortSignal.timeout(3000)});return r.ok?await r.json() as T:null}catch{return null}}
export async function getPublicPortfolioData():Promise<PortfolioData|null>{
 const [published,projects,sections,config,articles,graph]=await Promise.all([read<PublishedProfile>('profile'),read<ProjectDetail[]>('projects'),read<Sections>('sections'),read<Omit<SiteConfig,'journalEnabled'>>('site-config'),read<JournalPage>('journal?size=3'),read<ConstellationGraph>('constellation')]);
 if(!published)return process.env.NODE_ENV==='development'?(await import('@/dev/preview-content')).previewContent:null;
 const {email,github,linkedin,socialLinks,...profile}=published;const liveProjects=projects??[];const liveSections=sections??{experience:[],skills:[],education:[]};
 return {profile,contact:{email,socials:[...(github?[{label:'GitHub',url:github}]:[]),...(linkedin?[{label:'LinkedIn',url:linkedin}]:[]),...(socialLinks??[])]},config:{...config,journalEnabled:!!articles?.items.length},articles:articles?.items??[],projects:liveProjects,...liveSections,graph:graph??{nodes:[],edges:[]}};
}
export async function getFeaturedProjects():Promise<ProjectDetail[]>{return ((await getPublicPortfolioData())?.projects??[]).filter(p=>p.featured!==false)}
export async function getProjectBySlug(slug:string):Promise<ProjectDetail|undefined>{return (await getPublicPortfolioData())?.projects.find(p=>p.slug===slug)}
export async function getConstellationGraph():Promise<ConstellationGraph|null>{return (await getPublicPortfolioData())?.graph??null}

export async function getArticleBySlug(slug:string):Promise<ArticleDetail|null>{return read<ArticleDetail>('journal/'+encodeURIComponent(slug))}

export async function getJournalPage(page:number):Promise<JournalPage|null>{return read<JournalPage>(`journal?page=${page}&size=12`)}

export async function getSitemapData():Promise<{projects:string[];articles:string[]}|null>{return read('sitemap-data')}
