import type {Metadata} from 'next';
import {connection} from 'next/server';
import {getPublicPortfolioData} from '@/lib/content';
import './globals.css';
import {SectionNavigation} from '@/components/section-navigation';
export async function generateMetadata():Promise<Metadata>{const data=await getPublicPortfolioData();const config=data?.config;const origin=config?.canonicalOrigin;const siteName=data?.profile.name||'Portfolio';const description=config?.siteDescription||data?.profile.intro||'Software engineering projects and experience.';return {title:{default:siteName,template:`%s | ${siteName}`},description,openGraph:{title:siteName,description},twitter:{card:'summary',title:siteName,description},...(origin?{metadataBase:new URL(origin)}:{})}}
export default async function RootLayout({children}:{children:React.ReactNode}){await connection();const data=await getPublicPortfolioData();const color=data?.config.theme?.accent;const style=color?({'--accent':color} as React.CSSProperties):undefined;return <html lang="en" data-scroll-behavior="smooth" style={style}><body><SectionNavigation/>{children}</body></html>}
