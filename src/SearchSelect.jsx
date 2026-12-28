import React, { useId, useState } from "react";
import Select from "react-select";
import { ClearSearch } from "./SearchInput";

function QueryIndicator({ selectProps }) {
  return <ClearSearch onClear={() => selectProps.onInputChange("")} />;
}

const normalize = (text) => String(text).normalize("NFC").toLowerCase().trim();

export default function SearchSelect({
  label,
  choices,
  value,
  onSelect,
  onCreate,
  createLabel = "Add " + label.toLowerCase(),
  required,
  disabled,
  multiple = false,
  all = false,
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [portal, setPortal] = useState(null);
  const options = choices.map((entry) => {
    const [key, name, extra = ""] = Array.isArray(entry)
      ? entry
      : [entry, entry];
    return {
      value: String(key),
      label: name,
      search: normalize(name + " " + extra),
    };
  });
  const words = normalize(query).split(/\s+/);
  const matches = options.filter((option) =>
    words.every((word) => option.search.includes(word)),
  );
  if (onCreate && !matches.length) {
    const name = query.trim();
    matches.push({
      value: "create-record",
      label: "＋ " + createLabel + (name ? " “" + name + "”" : ""),
      createName: name,
    });
  }
  const selected = multiple
    ? (value ?? [])
        .map((key) => options.find((o) => o.value === String(key)))
        .filter(Boolean)
    : (options.find((o) => o.value === String(value)) ?? null);
  return (
    <div className="lookup">
      <label htmlFor={id}>{label}</label>
      <Select
        inputId={id}
        classNamePrefix="lookup"
        aria-label={label}
        options={matches}
        inputValue={query}
        onInputChange={setQuery}
        value={selected}
        onChange={(choice) =>
          choice?.createName !== undefined
            ? onCreate(choice.createName)
            : onSelect(
                multiple ? choice.map((o) => o.value) : (choice?.value ?? ""),
              )
        }
        isDisabled={disabled}
        isClearable={!required && !query}
        components={
          query
            ? { DropdownIndicator: QueryIndicator, IndicatorSeparator: null }
            : {}
        }
        required={required}
        isMulti={multiple}
        isSearchable
        placeholder={all ? "All" : "Search and select…"}
        filterOption={null}
        noOptionsMessage={({ inputValue }) =>
          inputValue ? "No matching results" : "No options available"
        }
        onFocus={(e) => setPortal(e.target.closest("dialog"))}
        menuPortalTarget={portal}
        menuPosition="fixed"
        menuPlacement="auto"
        maxMenuHeight={235}
        minMenuHeight={115}
        closeMenuOnSelect={!multiple}
        tabSelectsValue={false}
        styles={{ menuPortal: (base) => ({ ...base, zIndex: 20 }) }}
        theme={(theme) => ({
          ...theme,
          borderRadius: 4,
          spacing: { ...theme.spacing, controlHeight: 34, baseUnit: 3 },
          colors: {
            ...theme.colors,
            primary: "#1460e8",
            primary25: "var(--hover, #edf4ff)",
            primary50: "var(--tint, #dbeafe)",
            neutral0: "var(--surface, white)",
            neutral5: "var(--panel, #f2f5f9)",
            neutral10: "var(--tint, #e5efff)",
            neutral20: "var(--line, #d9e0ea)",
            neutral50: "var(--subtle, #718098)",
            neutral80: "var(--ink, #1d314e)",
          },
        })}
      />
    </div>
  );
}
