export interface ContactLinks { email: string; socials: {label:string; url:string}[] }
export interface Profile { name:string; role:string; location:string; tagline:string; intro:string; about:string }
export interface SiteConfig { journalEnabled:boolean }
export interface ProjectSummary { slug:string; title:string; summary:string; tags:string[]; sourceUrl:string; art:'stay'|'geo' }
export interface ProjectDetail extends ProjectSummary { sections:{heading:string; body:string}[] }
export interface ExperienceEntry { title:string; organization:string; location:string; period:string; summary:string; achievements:string[] }
export interface SkillCategory { name:string; description:string; skills:string[]; icon:string }
export interface EducationEntry { institution:string; credential:string; location:string; period:string }
export interface GraphNode { id:string; label:string; type:'project'|'technology'; description:string; x:number; y:number; href?:string }
export interface ConstellationGraph { nodes:GraphNode[]; edges:[string,string][] }
export interface PortfolioData { profile:Profile; config:SiteConfig; contact:ContactLinks; projects:ProjectDetail[]; experience:ExperienceEntry[]; skills:SkillCategory[]; education:EducationEntry[]; graph:ConstellationGraph }