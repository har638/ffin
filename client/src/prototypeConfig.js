// Static prototype mode is enabled only for the GitHub Pages build.
// The normal Vite development and full-stack builds keep using the API.
export const isPrototype = Boolean(
  import.meta.env && import.meta.env.VITE_PROTOTYPE_MODE === 'true'
);

export function requestLink(slug = '') {
  if (isPrototype) {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}#/request/${slug}`;
  }
  return `${window.location.origin}/request/${slug}`;
}
