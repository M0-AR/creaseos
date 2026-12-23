export const APP_BASE_PATH =
  process.env.NEXT_PUBLIC_BASE_PATH ??
  (process.env.NODE_ENV === "production" ? "/creaseos/app" : "");

export function withBasePath(path: string): string {
  if (!path.startsWith("/")) return path;
  return `${APP_BASE_PATH}${path}`;
}

export function appAbsoluteUrl(path: string, origin = window.location.origin): string {
  const base = origin.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const prefix = APP_BASE_PATH && APP_BASE_PATH !== "/" ? APP_BASE_PATH.replace(/\/+$/, "") : "";
  return `${base}${prefix}${suffix}`;
}
