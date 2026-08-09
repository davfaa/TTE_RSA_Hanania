export function render(html, fields) {
  return (html || "").replace(/\{([a-zA-Z0-9_]+)\}/g, (m, k) => (fields[k] != null && fields[k] !== "" ? fields[k] : m));
}
