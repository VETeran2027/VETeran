import { useState } from "react";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useAndroidKeyboardInset } from "@/dom/platform";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../../auth/SessionContext";
import Avatar from "../ui/Avatar";
import Button from "../ui/Button";
import { MenuIcon, PawIcon, XIcon } from "../ui/icons";
import type { CurrentUser } from "../../types";
import NotificationBell from "../NotificationBell";
import { formatShortDate } from "../../lib/format";
import { Link, NavLink, useNavigate } from "@/dom/router";
import { Button as HButton, Div, Footer, Header, Nav, P, PageScrollProvider, Span, usePageScrollHost } from "@/dom/dom";

/*
 * `open: true` means the route works without an account.
 *
 * A navigation menu is a list of places you can go, so a signed-out visitor
 * only sees the routes that work without an account. The flags mirror the
 * route guards in src/app (anything rendered with `auth`).
 */
const NAV_ITEMS: Array<{ to: string; label: string; open?: boolean }> = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/analyze", label: "Analyze" },
  { to: "/symptom-check", label: "Symptom checker", open: true },
  { to: "/pets", label: "My Pets" },
  { to: "/calendar", label: "Calendar" },
  { to: "/new-owner-guide", label: "Owner Guide", open: true },
  { to: "/community", label: "Community", open: true },
  { to: "/vets", label: "Vets", open: true },
  { to: "/appointments", label: "Appointments" },
];

function navLinkClasses({ isActive }: { isActive: boolean }): string {
  return `rounded-lg px-3 py-2.5 text-base font-medium ${
    isActive ? "bg-primary-50 text-primary-700" : "text-slate-700"
  }`;
}

/** Explains an active suspension or ban to the account it applies to. */
function RestrictionBanner({ user }: { user: CurrentUser }) {
  const until = user.suspended_until ? new Date(user.suspended_until) : null;
  return (
    <Div className="border-b border-amber-200 bg-amber-50" role="alert">
      <Div className="px-4 py-3 text-sm text-amber-900">
        <P className="font-semibold">
          {user.account_status === "banned"
            ? "Your account has been banned."
            : until
              ? `Your account is suspended until ${formatShortDate(until)}.`
              : "Your account is suspended."}
        </P>
        <P className="mt-0.5">
          You can still browse, but posting, commenting, and reporting are turned off.
          {user.moderation_note ? ` Moderator's note: ${user.moderation_note}` : ""}
        </P>
      </Div>
    </Div>
  );
}

/** The navigation menu, opened from the header's menu button. */
function MenuSheet({ user, onClose }: { user: CurrentUser | null; onClose: () => void }) {
  const { logout } = useSession();
  const navigate = useNavigate();
  const navItems = user ? NAV_ITEMS : NAV_ITEMS.filter((item) => item.open);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#ffffff" }} contentContainerStyle={{ paddingBottom: 32 }}>
      <Nav aria-label="Main" className="flex flex-col gap-1 border-t border-slate-200 px-4 py-3">
        {navItems.map((item) => (
          <NavLink key={item.to} to={item.to} className={navLinkClasses} onClick={onClose}>
            {item.label}
          </NavLink>
        ))}

        {user ? (
          <>
            <Div className="my-1 border-t border-slate-100" />
            <Div className="flex items-center gap-2 px-3 py-2">
              <Avatar name={user.display_name} src={user.avatar_url} size="sm" />
              <Div className="min-w-0 flex-1">
                <Span className="truncate text-sm font-semibold text-slate-800">{user.display_name}</Span>
                <Span className="truncate text-xs text-slate-500">{user.email}</Span>
              </Div>
            </Div>
            <NavLink to="/profile" className={navLinkClasses} onClick={onClose}>
              My profile
            </NavLink>
            <NavLink to="/settings" className={navLinkClasses} onClick={onClose}>
              Settings
            </NavLink>
            {user.role === "admin" && (
              <>
                <NavLink to="/admin/verifications" className={navLinkClasses} onClick={onClose}>
                  Vet verification queue
                </NavLink>
                <NavLink to="/admin/reports" className={navLinkClasses} onClick={onClose}>
                  Reported content
                </NavLink>
              </>
            )}
            <HButton
              onClick={() => {
                onClose();
                logout();
                navigate("/", { replace: true });
              }}
              className="rounded-lg px-3 py-2.5 text-left text-base font-medium text-rose-600"
            >
              Sign out
            </HButton>
          </>
        ) : (
          <>
            <Div className="my-1 border-t border-slate-100" />
            <Link to="/signup" onClick={onClose} className="px-3 py-1">
              <Button className="w-full">Get started</Button>
            </Link>
            <NavLink to="/login" className={navLinkClasses} onClick={onClose}>
              Sign in
            </NavLink>
          </>
        )}
      </Nav>
    </ScrollView>
  );
}

/**
 * The frame around every screen: header with the menu and notifications, the
 * screen's content in a scroll view, and the footer at the end of the content.
 * The voice assistant lives in the root layout so it survives navigation.
 */
export default function AppLayout({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useSession();
  const insets = useSafeAreaInsets();
  const host = usePageScrollHost();
  const keyboardInset = useAndroidKeyboardInset();

  return (
    <View style={{ flex: 1, backgroundColor: "#f8fafc" }}>
      <View style={{ paddingTop: insets.top, backgroundColor: "#ffffff", zIndex: 40 }}>
        <Header className="border-b border-slate-200 bg-white">
          <Div className="flex items-center gap-4 px-4 py-3">
            <Link to={user ? "/dashboard" : "/"} className="flex items-center gap-2" onClick={() => setMenuOpen(false)}>
              <PawIcon className="h-6 w-6 text-primary-600" />
              <Span className="text-lg font-bold text-slate-800">VETeran</Span>
            </Link>

            <Div className="ml-auto flex items-center gap-1">
              {user && <NotificationBell />}
              <HButton
                onClick={() => setMenuOpen((open) => !open)}
                aria-label="Toggle navigation menu"
                aria-expanded={menuOpen}
                className="rounded-lg p-2 text-slate-600"
              >
                {menuOpen ? <XIcon className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
              </HButton>
            </Div>
          </Div>
        </Header>
      </View>

      {menuOpen ? (
        <MenuSheet user={user} onClose={() => setMenuOpen(false)} />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} enabled={Platform.OS === "ios"}>
          {user && !user.can_participate && <RestrictionBanner user={user} />}
          {scroll ? (
            <ScrollView
              ref={host.ref}
              onScroll={host.onScroll}
              scrollEventThrottle={32}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ flexGrow: 1 }}
            >
              <PageScrollProvider value={host}>
                {/* Extra bottom padding keeps the last control clear of the
                    assistant bubble in the corner. */}
                <View style={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 24, paddingBottom: 96 + keyboardInset }}>{children}</View>
                <Footer className="border-t border-slate-200 bg-white">
                  <Div className="flex flex-col gap-2 px-4 py-6 text-xs text-slate-500" style={{ paddingBottom: 24 + insets.bottom }}>
                    <P>VETeran — AI-assisted veterinary platform (student project MVP).</P>
                    <P>AI estimates are informational only, not a substitute for a veterinary examination.</P>
                  </Div>
                </Footer>
              </PageScrollProvider>
            </ScrollView>
          ) : (
            <View style={{ flex: 1, paddingBottom: insets.bottom }}>{children}</View>
          )}
        </KeyboardAvoidingView>
      )}
    </View>
  );
}
