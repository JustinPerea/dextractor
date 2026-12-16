// One place that turns a Fireworks HTTP error into a message a person can act
// on. A 402 means the account has no credits left: every live script stops
// its model calls there, says so plainly, and does not retry.

export const OUT_OF_CREDITS = "Fireworks refused: out of credits (HTTP 402). Live model calls stop here and are not retried; add credits to the Fireworks account, then run again. The no-key paths (demo:image, replay:nexus, replay:image) need no credits.";

export class FireworksOutOfCredits extends Error {
  readonly status = 402;
  constructor() { super(OUT_OF_CREDITS); this.name = "FireworksOutOfCredits"; }
}

export function isOutOfCredits(err: unknown): err is FireworksOutOfCredits {
  return err instanceof FireworksOutOfCredits || (!!err && typeof err === "object" && (err as { name?: string }).name === "FireworksOutOfCredits");
}

/** The error for a non-ok Fireworks response: out of credits for 402, otherwise the status and a redacted snippet of the body. */
export function fireworksHttpError(what: string, status: number, body = ""): Error {
  if (status === 402) return new FireworksOutOfCredits();
  return new Error(`${what} HTTP ${status}: ${body.slice(0, 200).replace(/fw_[A-Za-z0-9]+/g, "[redacted]")}`);
}
