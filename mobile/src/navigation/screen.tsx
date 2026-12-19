import type { ComponentType } from "react";
import RequireAdmin from "../auth/RequireAdmin";
import RequireAuth from "../auth/RequireAuth";
import AppLayout from "../components/layout/AppLayout";

interface ScreenOptions {
  /** Needs a signed-in account (the web app's `RequireAuth`). */
  auth?: boolean;
  /** Administrators only (the web app's `RequireAdmin`). */
  admin?: boolean;
}

/**
 * One route = one page inside the shared frame, with the same guard the web
 * route table gave it. Every file in src/app is a single call to this.
 */
export function screen(Page: ComponentType, options: ScreenOptions = {}) {
  function Screen() {
    let content = <Page />;
    if (options.admin) content = <RequireAdmin>{content}</RequireAdmin>;
    else if (options.auth) content = <RequireAuth>{content}</RequireAuth>;
    return <AppLayout>{content}</AppLayout>;
  }
  Screen.displayName = `Screen(${Page.displayName ?? Page.name ?? "Page"})`;
  return Screen;
}
