/** Requests to the server */
export interface User { id: number; name: string; email: string; isAdmin: boolean }

export interface Boot {
    user: User | null;
    /** From the link in the email to choose a new password */
    reset: { token: string; email: string } | null;
    config: { fixed: 'choices' | 'all'; google: boolean };
    assets: string;
}

export const boot: Boot = JSON.parse(document.getElementById('boot')?.textContent ?? 'null');

export class ApiError extends Error {
    constructor(message: string, readonly status: number, readonly errors: Record<string, string[]> = {}) {
        super(message);
    }
}

export async function api<T = Record<string, never>>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, body?: unknown): Promise<T> {
    const token = document.querySelector<HTMLMetaElement>('meta[name=csrf-token]')?.content ?? '';
    const response = await fetch(url, {
        method,
        headers: {
            Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-TOKEN': token,
            ...(body !== undefined && { 'Content-Type': 'application/json' })
        },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = await response.json().catch(() => null);
    if (response.ok && data) return data as T;

    const errors = data?.errors ?? {};
    const message = (Object.values(errors)[0] as string[] | undefined)?.[0] ?? data?.message ?? data?.error;
    if (response.status === 419) throw new ApiError('The session has expired: reload the page. Your work is kept in this browser.', 419);
    throw new ApiError(message || `The server answered with an error (${response.status})`, response.status, errors);
}
