/** HTTP error and response helpers. Validation failures use {type, message, fieldErrors}. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message = '',
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const fail = (status: number, message = ''): never => {
  throw new ApiError(status, message);
};

export const invalid = (fields: Record<string, string>): never => {
  throw new ApiError(400, 'Please check the highlighted fields.', fields);
};

const NO_STORE = { 'Cache-Control': 'no-store' };

export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...NO_STORE, ...headers },
  });
}

export const noContent = () => new Response(null, { status: 204, headers: NO_STORE });

export function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 400 && error.fields) {
      return json(
        {
          type: 'VALIDATION_ERROR',
          message: 'Please check the highlighted fields.',
          fieldErrors: error.fields,
        },
        400,
      );
    }
    // Messages are short, user-safe reasons (never stack traces).
    return json(error.message ? { message: error.message } : {}, error.status);
  }
  console.error('Unhandled API error', error);
  return json({}, 500);
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_PATTERN.test(value);
export function uuidParam(value: string) {
  if (!isUuid(value)) fail(400);
  return value.toLowerCase();
}

export function intParam(url: URL, name: string, fallback: number) {
  const raw = url.searchParams.get(name);
  if (raw === null || raw === '') return fallback;
  if (!/^-?\d+$/.test(raw)) fail(400);
  return Number(raw);
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (!text) fail(400);
  try {
    return JSON.parse(text);
  } catch {
    return fail(400);
  }
}

export function clientIp(request: Request) {
  // Caddy overwrites X-Forwarded-For with the real remote address in production.
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'local'
  );
}
