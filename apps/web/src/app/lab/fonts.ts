import { JetBrains_Mono, Space_Grotesk } from 'next/font/google';

/** The Lab's two faces, shared by the Lab and its case studies. */
export const display = Space_Grotesk({ subsets: ['latin'], variable: '--lab-display', display: 'swap' });
export const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--lab-mono', display: 'swap' });
