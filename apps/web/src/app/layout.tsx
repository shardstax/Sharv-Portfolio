import type {Metadata} from 'next';
import {connection} from 'next/server';
import {getPublicPortfolioData} from '@/lib/content';
import './globals.css';
import {SectionNavigation} from '@/components/section-navigation';
export async function generateMetadata():Promise<Metadata>{const data=await getPublicPortfolioData();const config=data?.config;const origin=config?.canonicalOrigin;return {title:config?.siteTitle||'Portfolio',description:config?.siteDescription||'Selected work, experience, and engineering.',openGraph:{title:config?.siteTitle||'Portfolio',description:config?.siteDescription||'Selected work, experience, and engineering.'},twitter:{card:'summary',title:config?.siteTitle||'Portfolio',description:config?.siteDescription||'Selected work, experience, and engineering.'},...(origin?{metadataBase:new URL(origin)}:{})}}
export default async function RootLayout({children}:{children:React.ReactNode}){await connection();const data=await getPublicPortfolioData();const color=data?.config.theme?.accent;const style=color?({'--accent':color} as React.CSSProperties):undefined;return <html lang="en" data-scroll-behavior="smooth" style={style}><body><SectionNavigation/>{children}</body></html>}
