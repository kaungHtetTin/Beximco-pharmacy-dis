import React, { useRef } from "react";
import { Search, X } from "lucide-react";

export function ClearSearch({ onClear }) {
  return (
    <button
      type="button"
      className="bare clear-search"
      aria-label="Clear search"
      onMouseDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      onTouchEnd={(event) => event.stopPropagation()}
      onClick={onClear}
    >
      <X aria-hidden="true" />
    </button>
  );
}

export default function SearchInput({ placeholder, label, value, onChange }) {
  const input = useRef(null);
  return (
    <div className="search">
      <Search aria-hidden="true" />
      <input
        ref={input}
        aria-label={label || placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value && (
        <ClearSearch
          onClear={() => {
            onChange("");
            input.current.focus();
          }}
        />
      )}
    </div>
  );
}
