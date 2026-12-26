/** An error whose message is safe and useful to show in the app. */
export class HubError extends Error {
  readonly status: 400 | 401 | 403 | 404 | 409 | 429 | 502;
  constructor(message: string, status: HubError["status"] = 502) {
    super(message);
    this.status = status;
  }
}

/**
 * fetch with a timeout and errors that name the service. The address is left
 * out of messages because calendar addresses are secrets.
 */
export async function fetchFrom(service: string, url: string, init: RequestInit = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    throw new HubError(timedOut ? `${service} took too long to answer` : `Couldn't reach ${service}`);
  }
  if (res.ok || res.status === 304) return res;
  await res.body?.cancel();
  if (res.status === 401 || res.status === 403) throw new HubError(`${service} refused the saved sign-in. Check it in Settings.`);
  if (res.status === 404) throw new HubError(`${service} couldn't find that (404)`, 404);
  if (res.status === 429) throw new HubError(`${service} is limiting requests. Try again in a few minutes.`);
  throw new HubError(`${service} answered with an error (${res.status})`);
}

export async function jsonFrom<T>(service: string, res: Response): Promise<T> {
  try {
    return (await res.json()) as T;
  } catch {
    throw new HubError(`${service} sent something unexpected. Check its address in Settings.`);
  }
}
