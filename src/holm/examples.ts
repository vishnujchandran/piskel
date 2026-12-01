import { app } from "@/app";
import { Events } from "@/Events";
import type { Piskel } from "@/model/Piskel";
import { Deserializer } from "@/utils/serialization/Deserializer";

// Only load a bundled example on an explicit example link; never import a caller-supplied URL.
export async function openExample(key: string | null): Promise<void> {
  if (!key || !["moon-moth", "pond-scout", "ember-lamp"].includes(key)) {
    return;
  }
  try {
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
