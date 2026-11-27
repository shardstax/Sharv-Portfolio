export async function csrf() {
  const r = await fetch('/api/v1/auth/csrf', { cache: 'no-store' });
  if (!r.ok) throw new Error('Cannot connect to the API.');
  return r.json() as Promise<{ token: string; headerName: string }>;
}
export async function mutate(url: string, method: string, body?: unknown) {
  const token = await csrf();
  return fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', [token.headerName]: token.token },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
}

export async function uploadStudioMedia(file: File, alt: string) {
  const token = await csrf();
  const body = new FormData();
  body.set('file', file);
  body.set('altText', alt.trim());
  const response = await fetch('/api/v1/admin/media', {
    method: 'POST',
    headers: { [token.headerName]: token.token },
    body,
  });
  if (!response.ok) throw new Error('Upload failed');
  return (await response.json()) as { id: string; altText: string };
}

export async function validationErrors(response: Response): Promise<Record<string, string>> {
  if (response.status !== 400) return {};
  try {
    const data = (await response.json()) as { fieldErrors?: Record<string, string> };
    return data.fieldErrors ?? {};
  } catch {
    return {};
  }
}
