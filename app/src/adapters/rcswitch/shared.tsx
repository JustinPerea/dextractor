// The bring-your-own-repo walkthrough sample: rc-switch 4.1.0 (MIT), a small
// public switch component with plain CSS classes. See docs/adapter-walkthrough.md.
import "rc-switch/assets/index.css";

/** The data-part / data-slot pair the probes name a part by. */
export function part(name: string, slot?: string): Record<string, string> {
  return slot ? { "data-part": name, "data-slot": slot } : { "data-part": name };
}
