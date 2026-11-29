/**
 * Extracts a human-readable error message from a failed HTTP Response,
 * falling back cleanly when the body is not valid JSON.
 *
 * @param res - Non-OK Fetch API Response.
 * @param fallback - Default message when JSON `error` field is absent.
 * @returns Resolved error message string.
 */
export async function extractApiError(res: Response, fallback: string): Promise<string> {
  try {
    const errJson: unknown = await res.json();
    if (
      typeof errJson === "object" &&
      errJson !== null &&
      "error" in errJson &&
      typeof (errJson as { error?: unknown }).error === "string" &&
      (errJson as { error: string }).error.trim().length > 0
    ) {
      return (errJson as { error: string }).error;
    }
  } catch {
    // Ignore non-JSON error bodies and return fallback
  }
  return fallback;
}

/**
 * Fetches JSON from an endpoint and returns `{ data, error }` metadata
 * with consistent HTTP and abort-safe error extraction.
 *
 * @param input - Request URL or RequestInfo.
 * @param init - Optional Fetch RequestInit options.
 * @param fallbackError - Message used if HTTP response fails without a JSON `error`.
 */
export async function fetchJsonSafe<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
  fallbackError = "Request failed"
): Promise<T> {
  const res = await fetch(input, init);
  if (!res.ok) {
    throw new Error(await extractApiError(res, fallbackError));
  }
  return (await res.json()) as T;
}
