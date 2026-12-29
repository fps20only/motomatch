export const themeKey = "motomatch-theme";

// Apply manual overrides before CSS paints, including in the standalone file.
export const themeScript = `try {
 const t = localStorage.getItem("${themeKey}");
 if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
} catch {}`;
