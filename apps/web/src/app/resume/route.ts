import { connection } from 'next/server';
import { migrate } from '@/server/db';
import { publishedProfile } from '@/server/services/content';
import { mediaFile } from '@/server/services/media';
import { record } from '@/server/services/insights';

/**
 * The published resume at a stable, shareable address (/resume). It opens in the browser;
 * /resume?download=1 saves it as "First-Last-Resume.pdf". Each request counts as a resume view.
 */
export async function GET(request: Request) {
  await connection();
  try {
    await migrate();
    const profile = await publishedProfile();
    if (!profile.resumeMediaId) return new Response('No resume has been published.', { status: 404 });
    const file = await mediaFile(profile.resumeMediaId, true);
    const name =
      (profile.name
        .trim()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '') || 'Resume') + '-Resume.pdf';
    const download = new URL(request.url).searchParams.has('download');
    const ascii = name.normalize('NFKD').replace(/[^\x20-\x7e]/g, '');
    file.headers.set(
      'Content-Disposition',
      `${download ? 'attachment' : 'inline'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    );
    file.headers.set('X-Robots-Tag', 'noindex');
    await record(request, 'resume');
    return file;
  } catch {
    return new Response('No resume has been published.', { status: 404 });
  }
}
