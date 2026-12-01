import { assertInitialized } from "@/utils/core";
import { app } from "@/app";
import { Events } from "@/Events";
import { Descriptor } from "@/model/piskel/Descriptor";
import type { Piskel } from "@/model/Piskel";
import { Serializer } from "@/utils/serialization/Serializer";
import { Deserializer } from "@/utils/serialization/Deserializer";
import { button, type Member } from "./session";

type Save = {
  key: string;
  revision: number;
  name: string;
  updated: number;
  width: number;
  height: number;
  frames: number;
};
function decode(text: string): Promise<Piskel> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(
      () =>
        reject(Error("Sprite could not be opened. Your canvas is unchanged.")),
      10000
    );
    Deserializer.deserialize(
      JSON.parse(text),
      (p) => {
        clearTimeout(timer);
        resolve(p);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}
export function installSaves(member: Member): () => boolean {
  const editor = assertInitialized(app.piskelController, "piskelController");
  let attached: Save | null = null,
    busy = false;
  $.subscribe(Events.PISKEL_RESET, () => {
    attached = null;
  });
  const tell = (text: string) =>
    $.publish(Events.SHOW_NOTIFICATION, [{ content: text, hideDelay: 5500 }]);
  async function request<T>(
    path: string,
    method = "GET",
    body?: string,
    revision?: number
  ): Promise<T> {
    const headers: Record<string, string> = { "x-piskel-scope": member.scope };
    if (body !== undefined) {
      headers["content-type"] = "application/json";
    }
    if (revision !== undefined) {
      headers["x-piskel-revision"] = String(revision);
    }
    const response = await fetch(`/api/sprites${path}`, {
      method,
      body,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) {
      const reason = await response.json().catch(() => ({}));
      if (
        response.status === 401 ||
        reason.error === "Account changed. Reload the editor."
      ) {
        window.dispatchEvent(new Event("piskel-check-session"));
      }
      throw Error(
        typeof reason.error === "string"
          ? reason.error
          : `Account storage unavailable (${response.status}).`
      );
    }
    return response.json();
  }
  async function action(f: () => Promise<void>) {
    if (busy) {
      return;
    }
    busy = true;
    document.body.classList.add("holm-working");
    try {
      await f();
    } catch (e) {
      tell(e instanceof Error ? e.message : "Account operation failed.");
    } finally {
      busy = false;
      document.body.classList.remove("holm-working");
    }
  }
  async function save() {
    const p = editor.getPiskel(),
      name = document
        .querySelector<HTMLInputElement>("#save-name")
        ?.value.trim(),
      description =
        document.querySelector<HTMLTextAreaElement>("#save-description")
          ?.value ?? "";
    if (!name) {
      throw Error("Give your sprite a title first.");
    }
    // Set descriptor only on success. A failed request leaves the open drawer and draft intact.
    const payload = JSON.parse(Serializer.serialize(p));
    payload.piskel.name = name;
    payload.piskel.description = description;
    const body = JSON.stringify(payload);
    if (new Blob([body]).size > 524288) {
      throw Error(
        "Account limit: 512 KiB. Use Save as .piskel for this sprite."
      );
    }
    const previous = attached?.name === name ? attached : null,
      key = previous?.key ?? crypto.randomUUID();
    const state = app.historyService?.getCurrentStateId();
    const fps = p.fps;
    const stored = await request<Save>(
      "/" + key,
      "PUT",
      body,
      previous?.revision ?? 0
    );
    if (editor.getPiskel() === p) {
      attached = stored;
      p.setDescriptor(new Descriptor(name, description));
      if (state === app.historyService?.getCurrentStateId() && fps === p.fps) {
        $.publish(Events.PISKEL_SAVED);
        $.publish(Events.CLOSE_SETTINGS_DRAWER);
      }
    }
    tell("Saved to your account.");
  }
  const dialog = document.createElement("dialog");
  dialog.className = "holm-library";
  dialog.setAttribute("aria-labelledby", "holm-library-title");
  const title = document.createElement("h2");
  title.id = "holm-library-title";
  title.textContent = "My saved sprites";
  const close = button("Close");
  close.onclick = () => dialog.close();
  const list = document.createElement("div");
  list.className = "holm-list";
  dialog.append(title, list, close);
  document.body.append(dialog);
  async function browse() {
    list.textContent = "Loading…";
    if (!dialog.open) {
      dialog.showModal();
    }
    let rows: Save[];
    try {
      rows = await request<Save[]>("");
    } catch (e) {
      list.textContent = "Could not load your saves. Close and try again.";
      throw e;
    }
    list.replaceChildren();
    if (!rows.length) {
      list.textContent =
        "No account saves yet. Use the Save drawer to save your first sprite.";
    }
    for (const r of rows) {
      const line = document.createElement("div"),
        label = document.createElement("span"),
        info = document.createElement("small");
      line.className = "holm-row";
      label.textContent = r.name;
      info.textContent = `${r.width} × ${r.height} · ${r.frames} frame${r.frames === 1 ? "" : "s"} · ${new Date(r.updated).toLocaleString()}`;
      label.append(info);
      const open = button("Open"),
        remove = button("Delete");
      open.onclick = () =>
        void action(async () => {
          if (
            !window.confirm(
              "Replace the current sprite with this account save?"
            )
          ) {
            return;
          }
          const record = await request<{ meta: Save; sprite: string }>(
            "/" + r.key
          );
          const model = await decode(record.sprite);
          if (!dialog.open) {
            return;
          }
          editor.setPiskel(model);
          attached = record.meta;
          $.publish(Events.PISKEL_SAVED);
          dialog.close();
          $.publish(Events.CLOSE_SETTINGS_DRAWER);
          tell("Opened from your account.");
        });
      remove.onclick = () =>
        void action(async () => {
          if (!window.confirm(`Delete “${r.name}” from your account?`)) {
            return;
          }
          await request("/" + r.key, "DELETE", undefined, r.revision);
          if (attached?.key === r.key) {
            attached = null;
          }
          await browse();
        });
      line.append(label, open, remove);
      list.append(line);
    }
  }
  document.body.classList.add("holm-member");
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    if (target.closest("[data-holm-save]")) {
      void action(save);
    } else if (target.closest("[data-holm-browse]")) {
      void action(browse);
    }
  });
  return () => busy;
}
