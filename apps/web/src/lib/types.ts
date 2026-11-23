export interface ContactLinks { email: string; socials: {label:string; url:string}[] }
export interface Profile { name:string; role:string; location:string; tagline:string; intro:string; about:string; resumeMediaId?:string|null; portraitMediaId?:string|null; portraitAlt?:string|null; socialLinks?:{label:string;url:string}[] }
export interface SectionConfig {key:string;order:number;enabled:boolean;showInNav:boolean;label:string}
export interface SiteConfig { journalEnabled:boolean; siteTitle?:string; siteDescription?:string; canonicalOrigin?:string|null; theme?:{preset:string;accent:string;heroMotifEnabled:boolean}; sections?:SectionConfig[]; featuredProjectsLimit?:number }
export interface ProjectSummary { slug:string; title:string; summary:string; tags:string[]; sourceUrl:string|null; featured?:boolean; sortOrder?:number; coverMediaId?:string|null; coverAlt?:string|null; skillIds?:string[]; gallery?:{id:string;alt:string}[]; art:'stay'|'geo' }
export interface ProjectDetail extends ProjectSummary { sections:{heading:string; body:string}[] }
export interface ExperienceEntry { title:string; organization:string; location:string; period:string; summary:string; achievements:string[]; skillIds?:string[] }
export interface SkillCategory { name:string; description:string; skills:string[]; icon:string; skillDetails?:{id:string;name:string;categoryId:string}[] }
export interface EducationEntry { institution:string; credential:string; location:string; period:string }
export interface ArticleSummary {slug:string;title:string;excerpt:string;category:string;tags:string[];sortOrder:number;coverMediaId?:string|null;coverAlt?:string|null}
export interface ArticleDetail extends ArticleSummary {bodyMarkdown:string;attachments?:{id:string;alt:string}[]}
export interface GraphNode { id:string; label:string; type:'project'|'technology'|'experience'|'experience'; description:string; x:number; y:number; href?:string }
export interface ConstellationGraph { nodes:GraphNode[]; edges:[string,string][] }
export interface PortfolioData { profile:Profile; config:SiteConfig; contact:ContactLinks; projects:ProjectDetail[]; experience:ExperienceEntry[]; skills:SkillCategory[]; education:EducationEntry[]; graph:ConstellationGraph; articles?:ArticleSummary[] }