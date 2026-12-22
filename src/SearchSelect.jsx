import React, { useId, useState } from "react";
import Select from "react-select";

const normalize = (text) => String(text).normalize("NFC").toLowerCase().trim();

export default function SearchSelect({
  label,
  choices,
  value,
  onSelect,
  required,
  disabled,
  multiple = false,
  all = false,
}) {
  const id = useId();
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
        options={options}
        value={selected}
        onChange={(choice) =>
          onSelect(
            multiple ? choice.map((o) => o.value) : (choice?.value ?? ""),
          )
        }
        isDisabled={disabled}
        isClearable={!required}
        required={required}
        isMulti={multiple}
        isSearchable
        placeholder={all ? "All" : "Search and select…"}
        filterOption={({ data }, input) =>
          normalize(input)
            .split(/\s+/)
            .every((word) => data.search.includes(word))
        }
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
          borderRadius: 6,
          colors: {
            ...theme.colors,
            primary: "#1460e8",
            primary25: "#edf4ff",
            primary50: "#dbeafe",
            neutral20: "#d9e0ea",
          },
        })}
      />
    </div>
  );
}
