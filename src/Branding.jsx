import React, { useRef, useSyncExternalStore } from "react";
import { Upload } from "lucide-react";

let current = {};
const listeners = new Set();
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function useIcons() {
  return useSyncExternalStore(subscribe, () => current);
}
export function applyIcons(icons) {
  current = icons;
  document.querySelector('link[rel="icon"]').href = icons[64] || "/icon192.png";
  document.querySelector('link[rel="apple-touch-icon"]').href =
    icons[192] || "/icon192.png";
  listeners.forEach((notify) => notify());
}
fetch("/branding.php")
  .then((r) => (r.ok ? r.json() : null))
  .then((icons) => {
    if (icons && !icons.error) applyIcons(icons);
  })
  .catch(() => {}); // Keep bundled icons when offline.

async function resize(file, sizes) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  )
    throw Error("Choose a PNG, JPG or WebP file up to 5 MB.");
  const image = await createImageBitmap(file).catch(() => {
    throw Error("Cannot read this image. Choose another file.");
  });
  try {
    const result = {};
    for (const size of sizes) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      const scale = size / Math.max(image.width, image.height);
      const w = image.width * scale,
        h = image.height * scale;
      ctx.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
      result[size] = canvas.toDataURL("image/png");
    }
    return result;
  } finally {
    image.close();
  }
}

function IconField({ name, label, sizes, hint, d, edit, busy, wait, err }) {
  const icons = useIcons();
  const input = useRef(null);
  const size = sizes[0];
  const src = d[name] === undefined ? icons[size] : d[name]?.[size];
  async function upload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    wait(true);
    err("");
    try {
      edit({ [name]: await resize(file, sizes) });
    } catch (error) {
      err(error.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="icon-field">
      <img alt={label + " preview"} src={src || "/icon192.png"} />
      <div>
        <strong>{label}</strong>
        <sub>{hint}</sub>
        <input
          hidden
          ref={input}
          type="file"
          aria-label={label}
          accept="image/png,image/jpeg,image/webp"
          onChange={upload}
        />
        <div className="actions">
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current.click()}
          >
            <Upload />
            Upload
          </button>
          {src && (
            <button
              type="button"
              disabled={busy}
              onClick={() => edit({ [name]: null })}
            >
              Use default
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Branding(props) {
  return (
    <>
      <p>
        These images are public and appear for everyone. Choose square PNG, JPG
        or WebP files up to 5 MB each.
      </p>
      <IconField
        {...props}
        name="app"
        label="App icon"
        sizes={[192, 512]}
        hint="Sign-in, sidebar and home screen · 512 × 512 recommended"
      />
      <IconField
        {...props}
        name="favicon"
        label="Favicon"
        sizes={[64]}
        hint="Browser tabs · 64 × 64 recommended"
      />
    </>
  );
}
