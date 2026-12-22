import React, { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function PasswordField({ label, ...props }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const action = (visible ? "Hide " : "Show ") + label.toLowerCase();
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="password-field">
      <label htmlFor={id}>{label}</label>
      <input
        {...props}
        id={id}
        type={visible ? "text" : "password"}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
      />
      <button
        type="button"
        aria-label={action}
        aria-controls={id}
        title={action}
        onClick={() => setVisible((value) => !value)}
      >
        <Icon size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
