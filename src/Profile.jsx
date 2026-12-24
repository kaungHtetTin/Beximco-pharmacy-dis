import PasswordField from "./PasswordField";
import React, { useRef } from "react";
import { Camera, KeyRound, Trash2 } from "lucide-react";

export function Avatar({ name, photo }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  return photo ? (
    <img className="avatar" src={photo} alt="" />
  ) : (
    <b className="avatar">{initials || "?"}</b>
  );
}

async function portrait(file) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  )
    throw new Error("Choose a JPG, PNG or WebP image up to 5 MB.");
  let image;
  try {
    image = await createImageBitmap(file);
    const size = Math.min(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 256, 256);
    ctx.drawImage(
      image,
      (image.width - size) / 2,
      (image.height - size) / 2,
      size,
      size,
      0,
      0,
      256,
      256,
    );
    return canvas.toDataURL("image/jpeg", 0.9);
  } catch {
    throw new Error("Cannot read this image. Try another photo.");
  } finally {
    image?.close();
  }
}

export function ProfileFields({ passwordOnly, me, d, edit, busy, wait, err }) {
  const input = useRef(null);
  const photo = d.photo === undefined ? me.photo : d.photo;
  async function upload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    wait(true);
    err("");
    try {
      edit({ photo: await portrait(file) });
    } catch (error) {
      err(error.message);
    } finally {
      wait(false);
    }
  }
  function password(label, key, autoComplete) {
    return (
      <PasswordField
        label={label}
        autoComplete={autoComplete}
        value={d[key] || ""}
        onChange={(e) => edit({ [key]: e.target.value })}
        name={key}
        required={
          passwordOnly ||
          !!(d.currentPassword || d.newPassword || d.confirmPassword)
        }
      />
    );
  }
  const fields = (
    <div className="stack">
      <input
        type="hidden"
        name="username"
        autoComplete="username"
        value={me.code}
      />
      <sub>
        Use at least 10 characters. Changing your password signs you out on
        other devices.
      </sub>
      {password("Current password", "currentPassword", "current-password")}
      {password("New password", "newPassword", "new-password")}
      {password("Confirm new password", "confirmPassword", "new-password")}
    </div>
  );
  if (passwordOnly)
    return (
      <>
        <strong>
          {me.name} · {me.code}
        </strong>
        {fields}
      </>
    );
  return (
    <>
      <div className="profile-photo">
        <Avatar name={d.name} photo={photo} />
        <div>
          <input
            hidden
            ref={input}
            type="file"
            aria-label="Profile photo"
            accept="image/jpeg,image/png,image/webp"
            onChange={upload}
          />
          <div className="actions">
            <button
              type="button"
              disabled={busy}
              onClick={() => input.current.click()}
            >
              <Camera />
              {photo ? "Change photo" : "Upload photo"}
            </button>
            {photo && (
              <button
                type="button"
                className="bare danger"
                aria-label="Remove photo"
                title="Remove photo"
                disabled={busy}
                onClick={() => {
                  edit({ photo: null });
                  err("");
                }}
              >
                <Trash2 />
              </button>
            )}
          </div>
          <sub>JPG, PNG or WebP · Up to 5 MB</sub>
        </div>
      </div>
      <div className="box">
        <strong>{me.role === "Office" ? "Company Office" : me.role}</strong> ·{" "}
        {me.code}
        {me.tm && " · TM " + me.tm}
        {me.rsm && " · RSM " + me.rsm}
      </div>
      <label>
        Display name
        <input
          autoComplete="name"
          required
          maxLength={120}
          value={d.name}
          onChange={(e) => edit({ name: e.target.value })}
        />
      </label>
      <label>
        Phone number
        <input
          autoComplete="tel"
          type="tel"
          maxLength={40}
          value={d.phone}
          onChange={(e) => edit({ phone: e.target.value })}
        />
      </label>
      <details className="password-options">
        <summary>
          <KeyRound /> Change password
        </summary>
        {fields}
      </details>
    </>
  );
}
