import type { Metadata } from 'next';
import './globals.css';
export const metadata:Metadata={title:'Sharv Dalal — Backend Software Engineer',description:'Selected work, experience, and engineering by Sharv Dalal.'};
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en" data-scroll-behavior="smooth"><body>{children}</body></html>; }