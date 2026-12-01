import { app } from "@/app";
import { Events } from "@/Events";
import type { Piskel } from "@/model/Piskel";
import { Deserializer } from "@/utils/serialization/Deserializer";

// Only load a bundled example on an explicit example link; never import a caller-supplied URL.
export async function openExample(params: URLSearchParams): Promise<void> {
  const key = params.get("spriteKey") ?? params.get("example");
  if (!key || !/^[a-z][a-z0-9-]{0,63}$/.test(key)) {
    return;
  }
  try {
    const catalog = await fetch("/examples/catalog.json", {
      signal: AbortSignal.timeout(6000)
    });
    if (!catalog.ok) {
      throw Error("Could not load example catalog");
    }
    const keys: unknown = await catalog.json();
    if (!Array.isArray(keys) || !keys.includes(key)) {
      return;
    }
    const r = await fetch(`/examples/${key}.piskel`, {
      signal: AbortSignal.timeout(6000)
    });
    if (!r.ok) {
      throw Error();
    }
    const data = await r.json();
    const sprite = await new Promise<Piskel>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(Error()), 6000);
      Deserializer.deserialize(
        data,
        (p) => {
          window.clearTimeout(timer);
          resolve(p);
        },
        () => {
          window.clearTimeout(timer);
          reject(Error());
        }
      );
    });
    app.piskelController?.setPiskel(sprite);
    $.publish(Events.PISKEL_SAVED);
    // The public gallery's spriteKey is a one-time import, not a remote save ID.
    if (params.has("spriteKey")) {
      const url = new URL(window.location.href);
      url.searchParams.delete("spriteKey");
      url.searchParams.delete("code");
      window.history.replaceState(null, "", url);
    }
  } catch {
    $.publish(Events.SHOW_NOTIFICATION, [
      {
        content:
          "Could not open the example. You can still draw on the blank canvas.",
        hideDelay: 6000
      }
    ]);
  }
}
