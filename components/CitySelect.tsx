import { citiesByProvince, mainCities } from "@/config/site";

/**
 * A city in Nepal: the main cities first, then every city grouped by province (the phone's
 * own picker shows the groups). A saved city that's no longer on the list is kept as an option.
 */
export function CitySelect({
  name = "city",
  defaultValue,
  placeholder,
  className = "input",
  required,
  id,
  onChange,
  ...aria
}: {
  name?: string;
  defaultValue?: string | null;
  placeholder?: string;
  className?: string;
  required?: boolean;
  id?: string;
  onChange?: (value: string) => void;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const known = Object.values(citiesByProvince).some((list) => (list as readonly string[]).includes(defaultValue ?? ""));
  return (
    <select
      id={id}
      name={name}
      defaultValue={defaultValue ?? ""}
      required={required}
      className={className}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      {...aria}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {defaultValue && !known && <option value={defaultValue}>{defaultValue}</option>}
      <optgroup label="Main cities">
        {mainCities.map((c) => (
          <option key={`m-${c}`} value={c}>
            {c}
          </option>
        ))}
      </optgroup>
      {Object.entries(citiesByProvince).map(([province, list]) => (
        <optgroup key={province} label={province}>
          {list.map((c) => (
            <option key={`${province}-${c}`} value={c}>
              {c}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
