import localFont from 'next/font/local';

/**
 * The Lab's two faces, shared by the Lab and its case studies. They ship with the site (Latin
 * subsets of the variable fonts) so builds never depend on reaching Google Fonts.
 */
export const display = localFont({
  src: './fonts/space-grotesk-latin.woff2',
  variable: '--lab-display',
  weight: '300 700',
  display: 'swap',
});
export const mono = localFont({
  src: './fonts/jetbrains-mono-latin.woff2',
  variable: '--lab-mono',
  weight: '400 700',
  display: 'swap',
});
