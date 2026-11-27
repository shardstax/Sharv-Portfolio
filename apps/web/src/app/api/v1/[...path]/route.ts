import { handle } from '@/server/router';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Context = { params: Promise<{ path: string[] }> };
const dispatch = async (request: Request, { params }: Context) => handle(request, (await params).path);

export { dispatch as GET, dispatch as POST, dispatch as PUT, dispatch as PATCH, dispatch as DELETE };
