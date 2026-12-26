import { useState } from "react";
import "./theme-picker.css";

const themes = [
  { id: "day", label: "Day", from: "#ffffff", to: "#2e5be6" },
  { id: "night", label: "Night", from: "#10151f", to: "#6f8fff" },
  { id: "sage", label: "Sage, low glare", from: "#bcc8c3", to: "#274b9e" },
  { id: "dusk", label: "Dusk, soft dark", from: "#484d5e", to: "#a9bcf5" },
];

/** Without a choice the page follows the system. public/theme.js applies a saved one before first paint. */
export function ThemePicker() {
  const [current, setCurrent] = useState(document.documentElement.dataset.theme);
  function pick(id: string) {
    setCurrent(id);
    document.documentElement.setAttribute("data-theme", id);
    try {
      localStorage.setItem("nimbus.theme", id);
    } catch {
      // Storage blocked: the choice lasts until reload.
    }
  }
  return (
    <fieldset className="themes">
      <legend className="visually-hidden">Color theme</legend>
      {themes.map((theme) => (
        <label key={theme.id} title={theme.label}>
          <input type="radio" name="theme" checked={current === theme.id} onChange={() => pick(theme.id)} aria-label={theme.label} />
          <span style={{ background: `linear-gradient(135deg, ${theme.from} 50%, ${theme.to} 50%)` }} />
        </label>
      ))}
    </fieldset>
  );
}
