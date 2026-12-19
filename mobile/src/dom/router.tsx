/**
 * The slice of react-router-dom the screens use, implemented on Expo Router.
 *
 * Screens keep calling `useNavigate()`, `<Link to>`, `useParams()`,
 * `useSearchParams()` and `useLocation()`. Expo Router has no per-entry
 * history state, so `navigate(to, { state })` keeps the state in memory keyed
 * by the destination path, which is all the screens use it for (a return path
 * after signing in, a prefilled post).
 */
import { Redirect, router, Slot, useGlobalSearchParams, useLocalSearchParams, usePathname, useSegments } from "expo-router";
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { A } from "./dom";

const historyState = new Map<string, unknown>();

function splitTarget(to: string): { pathname: string; search: string } {
  const [pathname, ...rest] = to.split("?");
  return { pathname: pathname || "/", search: rest.length ? `?${rest.join("?")}` : "" };
}

export interface NavigateOptions {
  replace?: boolean;
  state?: unknown;
}

export type To = string | { pathname?: string; search?: string };

function toString(to: To): string {
  if (typeof to === "string") return to;
  return `${to.pathname ?? usePathnameFallback}${to.search ?? ""}`;
}
const usePathnameFallback = "/";

export function navigateTo(to: To | number, options: NavigateOptions = {}): void {
  if (typeof to === "number") {
    if (router.canGoBack()) router.back();
    else router.replace("/");
    return;
  }
  const target = toString(to);
  const { pathname } = splitTarget(target);
  if (options.state !== undefined) historyState.set(pathname, options.state);
  else historyState.delete(pathname);
  if (options.replace) router.replace(target as never);
  else router.push(target as never);
}

export function useNavigate() {
  return navigateTo;
}

/** Path params only, e.g. { petId } for /pets/[petId]. */
export function useParams<T extends Record<string, string | undefined> = Record<string, string | undefined>>(): T {
  const params = useLocalSearchParams();
  const segments = useSegments();
  const names = new Set(
    (segments as string[]).filter((s) => s.startsWith("[")).map((s) => s.replace(/^\[+\.*|\]+$/g, "")),
  );
  const out: Record<string, string | undefined> = {};
  for (const name of names) {
    const v = params[name];
    out[name] = Array.isArray(v) ? v[0] : v;
  }
  return out as T;
}

function useQueryParams(): Record<string, string | string[]> {
  const params = useGlobalSearchParams();
  const segments = useSegments();
  const routeNames = new Set(
    (segments as string[]).filter((s) => s.startsWith("[")).map((s) => s.replace(/^\[+\.*|\]+$/g, "")),
  );
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(params)) {
    if (routeNames.has(k) || v === undefined) continue;
    out[k] = v as string | string[];
  }
  return out;
}

function toSearchParams(query: Record<string, string | string[]>): URLSearchParams {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (Array.isArray(v)) v.forEach((item) => sp.append(k, item));
    else sp.append(k, v);
  }
  return sp;
}

type SearchInit = URLSearchParams | Record<string, string> | string;

export function useSearchParams(): [
  URLSearchParams,
  (next: SearchInit | ((prev: URLSearchParams) => SearchInit), options?: NavigateOptions) => void,
] {
  const query = useQueryParams();
  const key = JSON.stringify(query);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const current = useMemo(() => toSearchParams(query), [key]);
  const set = (next: SearchInit | ((prev: URLSearchParams) => SearchInit)) => {
    const value = typeof next === "function" ? next(toSearchParams(query)) : next;
    const sp = value instanceof URLSearchParams ? value : new URLSearchParams(value as Record<string, string>);
    const params: Record<string, string | undefined> = {};
    for (const k of Object.keys(query)) params[k] = undefined;
    sp.forEach((v, k) => {
      params[k] = v;
    });
    router.setParams(params as never);
  };
  return [current, set];
}

export function useLocation() {
  const pathname = usePathname();
  const query = useQueryParams();
  const search = toSearchParams(query).toString();
  return {
    pathname,
    search: search ? `?${search}` : "",
    hash: "",
    state: historyState.get(pathname) ?? null,
    key: pathname,
  };
}

export function Navigate({ to, replace, state }: { to: To; replace?: boolean; state?: unknown }) {
  const target = toString(to);
  const { pathname } = splitTarget(target);
  if (state !== undefined) historyState.set(pathname, state);
  if (replace !== false) return <Redirect href={target as never} />;
  return <PushOnMount to={target} />;
}

function PushOnMount({ to }: { to: string }) {
  useEffect(() => {
    router.push(to as never);
  }, [to]);
  return null;
}

interface LinkProps {
  to: To;
  [key: string]: unknown;
  replace?: boolean;
  state?: unknown;
  className?: string;
  children?: ReactNode;
  onClick?: (event: { preventDefault: () => void }) => void;
}

export function Link({ to, replace, state, onClick, ...rest }: LinkProps) {
  const target = toString(to);
  return (
    <A
      {...rest}
      role="link"
      onClick={(event: { preventDefault: () => void }) => {
        onClick?.(event);
        event.preventDefault();
        navigateTo(target, { replace, state });
      }}
    />
  );
}
(Link as unknown as { __inline: boolean }).__inline = true;

interface NavLinkProps {
  to: To;
  replace?: boolean;
  state?: unknown;
  onClick?: (event: { preventDefault: () => void }) => void;
  [key: string]: unknown;
  className?: string | ((state: { isActive: boolean }) => string);
  children?: ReactNode | ((state: { isActive: boolean }) => ReactNode);
  end?: boolean;
}

export function NavLink({ to, className, children, end, ...rest }: NavLinkProps) {
  const pathname = usePathname();
  const target = splitTarget(toString(to)).pathname;
  const isActive = end || target === "/" ? pathname === target : pathname === target || pathname.startsWith(`${target}/`);
  return (
    <Link
      to={to}
      {...rest}
      aria-current={isActive ? "page" : undefined}
      className={typeof className === "function" ? className({ isActive }) : className}
    >
      {typeof children === "function" ? children({ isActive }) : children}
    </Link>
  );
}
(NavLink as unknown as { __inline: boolean }).__inline = true;

export const Outlet = Slot;
