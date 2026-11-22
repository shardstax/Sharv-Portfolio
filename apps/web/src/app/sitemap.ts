import type {MetadataRoute} from 'next';
import {getPublicPortfolioData,getSitemapData} from '@/lib/content';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{const [data,routes]=await Promise.all([getPublicPortfolioData(),getSitemapData()]);const origin=data?.config.canonicalOrigin;if(!data||!origin||!routes)return [];return ['/',...(routes.projects.length?['/projects']:[]),...routes.projects.map(slug=>'/projects/'+slug),...(routes.articles.length?['/journal',...routes.articles.map(slug=>'/journal/'+slug)]:[])].map(path=>({url:new URL(path,origin).toString()}))}
