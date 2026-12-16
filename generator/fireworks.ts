// One place that turns a Fireworks HTTP error into a message a person can act
// on. A 402 means the account cannot pay for more calls right now: either it
// is out of credits or the plan's rolling usage cap is reached. Every live
// script stops its model calls there, says so plainly with what the server
// said (including when the cap resets, if it says), and does not retry.

export const OUT_OF_CREDITS = "Fireworks refused (HTTP 402): out of credits, or the plan's rolling usage cap is reached. Live model calls stop here and are not retried; run again once the cap resets or the account has credits. The no-key paths (demo:image, replay:nexus, replay:image) need neither.";
export const OUT_OF_CREDITS_STOP = "Fireworks refused (HTTP 402): out of credits or usage cap reached";

/** When the cap resets, from the usual headers, if the server sent one. */
export function resetHint(headers?: Headers | null): string | undefined {
  if (!headers) return undefined;
  for (const name of ["retry-after", "x-ratelimit-reset", "x-ratelimit-reset-requests", "x-ratelimit-reset-tokens"]) {
    const v = headers.get(name)?.trim();
    if (!v) continue;
    if (/^\d+(\.\d+)?$/.test(v)) {
      const n = Number(v);
      // epoch seconds vs a delay in seconds
      const at = n > 1e9 ? new Date(n * 1000) : new Date(Date.now() + n * 1000);
      return `${name}: ${v} (about ${at.toISOString().replace(/\.\d+Z$/, "Z")})`;
    }
    return `${name}: ${v.slice(0, 80)}`;
  }
  return undefined;
}

export class FireworksOutOfCredits extends Error {
  readonly status = 402;
  readonly server: string;
  readonly reset?: string;
  constructor(server = "", reset?: string) {
    const said = server.replace(/fw_[A-Za-z0-9]+/g, "[redacted]").replace(/\s+/g, " ").trim().slice(0, 240);
    super(`${OUT_OF_CREDITS}${said ? ` Server said: ${said}` : ""}${reset ? ` Resets: ${reset}.` : ""}`);
    this.name = "FireworksOutOfCredits";
    this.server = said;
    this.reset = reset;
  }
}

export function isOutOfCredits(err: unknown): err is FireworksOutOfCredits {
  return err instanceof FireworksOutOfCredits || (!!err && typeof err === "object" && (err as { name?: string }).name === "FireworksOutOfCredits");
}

/** The error for a non-ok Fireworks response: the 402 stop (with the server's words and reset time), otherwise the status and a redacted snippet of the body. */
export function fireworksHttpError(what: string, status: number, body = "", headers?: Headers | null): Error {
  if (status === 402) return new FireworksOutOfCredits(body, resetHint(headers));
  return new Error(`${what} HTTP ${status}: ${body.slice(0, 200).replace(/fw_[A-Za-z0-9]+/g, "[redacted]")}`);
}
