import { useCallback, useEffect, useRef, useState } from "react";
import { Modal as RNModal, Pressable, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Link } from "@/dom/router";
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/client";
import { useSession } from "../auth/SessionContext";
import {
  AlertTriangleIcon,
  CalendarIcon,
  ChatIcon,
  CheckCircleIcon,
  ClockIcon,
  Spinner,
} from "./ui";
import { formatRelativeTime } from "../lib/format";
import type { AppNotification, EmailState, NotificationKind } from "../types";
import { Button, Div, P, Path, Span, Svg } from "@/dom/dom";
import type { ElementHandle } from "@/dom/dom";

/** How often the badge re-checks. Reminders are day-grained; this is plenty. */
const POLL_MS = 60_000;

const KIND_ICON: Record<NotificationKind, (props: { className?: string }) => React.ReactNode> = {
  reminder_due: ClockIcon,
  appointment_requested: CalendarIcon,
  appointment_confirmed: CheckCircleIcon,
  appointment_declined: AlertTriangleIcon,
  appointment_cancelled: AlertTriangleIcon,
  // A suggested time is a question waiting on the reader, so it gets the clock
  // rather than the warning triangle - nothing has gone wrong.
  appointment_reschedule_proposed: ClockIcon,
  appointment_rescheduled: CheckCircleIcon,
  appointment_reschedule_declined: CalendarIcon,
  appointment_message: ChatIcon,
  vet_note_added: ChatIcon,
  verification_approved: CheckCircleIcon,
  verification_rejected: AlertTriangleIcon,
  verification_revoked: AlertTriangleIcon,
  moderation_decision: AlertTriangleIcon,
};

/*
 * What to say about the email half, in words a reader can act on.
 *
 * The old interface printed "not emailed" against anything whose `emailed`
 * boolean was false, which covered three completely different situations: a
 * message queued two seconds ago and about to arrive, a message a mail server
 * refused, and a deployment with no mail server at all. Two of those are not
 * problems, and the one that is needed a different sentence from either.
 *
 * `sent` and `not_requested` say nothing. A note on every row that the email
 * went is noise, and so is announcing the absence of an email the reader
 * switched off themselves.
 */
const EMAIL_NOTE: Record<EmailState, string | null> = {
  sent: null,
  not_requested: null,
  queued: "email on its way",
  failed: "email could not be delivered",
  unavailable: "email unavailable on this server",
};

/*
 * The in-app half of notifications.
 *
 * Polls the count, not the list. A badge is a digit and the list is fifty
 * bodies; fetching the second to render the first would make the most frequent
 * request in the app also the largest. The list is only fetched when the panel
 * is actually opened.
 */
export default function NotificationBell() {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<ElementHandle>(null);
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();

  const refreshCount = useCallback(async () => {
    try {
      setUnread(await getUnreadCount());
    } catch {
      /* A badge that cannot load is not worth an error message. */
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void refreshCount();
    const timer = setInterval(() => void refreshCount(), POLL_MS);
    return () => clearInterval(timer);
  }, [user, refreshCount]);

  // Close on a click outside, matching the account menu beside it.
  // Tapping outside the panel closes it (the backdrop of the modal below).

  const openPanel = async () => {
    setOpen((current) => !current);
    if (items !== null) return;
    setLoading(true);
    try {
      setItems(await getNotifications());
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const readOne = async (notification: AppNotification) => {
    if (notification.read_at) return;
    // Optimistic: the panel is closing as this fires, and waiting for a round
    // trip to grey out a row the reader is already navigating away from would
    // only ever be visible as a flicker.
    setItems((current) =>
      (current ?? []).map((item) =>
        item.id === notification.id ? { ...item, read_at: new Date().toISOString() } : item,
      ),
    );
    setUnread((current) => Math.max(0, current - 1));
    try {
      await markNotificationRead(notification.id);
    } catch {
      void refreshCount();
    }
  };

  const readAll = async () => {
    setItems((current) =>
      (current ?? []).map((item) => ({ ...item, read_at: item.read_at ?? new Date().toISOString() })),
    );
    setUnread(0);
    try {
      await markAllNotificationsRead();
    } catch {
      void refreshCount();
    }
  };

  if (!user) return null;

  return (
    <Div ref={panelRef} className="relative">
      <Button
        onClick={() => void openPanel()}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="menu"
        className="relative rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
      >
        <BellIcon className="h-5 w-5" />
        {unread > 0 && (
          <Span className="absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
            {unread > 9 ? "9+" : unread}
          </Span>
        )}
      </Button>

      <RNModal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.15)" }} onPress={() => setOpen(false)}>
        <Pressable
          onPress={() => undefined}
          style={{
            position: "absolute",
            top: insets.top + 60,
            right: 8,
            width: Math.min(384, window.width - 16),
            maxHeight: window.height - insets.top - 96,
          }}
        >
        <Div
          role="menu"
          className="overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-slate-200"
        >
          <Div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
            <P className="text-sm font-semibold text-slate-800">Notifications</P>
            {unread > 0 && (
              <Button
                onClick={() => void readAll()}
                className="text-xs font-medium text-primary-600 hover:text-primary-700"
              >
                Mark all read
              </Button>
            )}
          </Div>

          <Div className="max-h-[420px] overflow-y-auto">
            {loading && (
              <Div className="flex justify-center py-8">
                <Spinner />
              </Div>
            )}

            {!loading && items !== null && items.length === 0 && (
              <P className="px-4 py-8 text-center text-sm text-slate-500">
                Nothing yet. Reminders and appointment updates will appear here.
              </P>
            )}

            {!loading &&
              (items ?? []).map((item) => {
                const Icon = KIND_ICON[item.kind] ?? ClockIcon;
                const body = (
                  <Div
                    className={`flex gap-3 px-4 py-3 ${item.read_at ? "bg-white" : "bg-primary-50/50"}`}
                  >
                    <Span className="mt-0.5 shrink-0 text-slate-400">
                      <Icon className="h-4 w-4" />
                    </Span>
                    <Div className="min-w-0 flex-1">
                      <P className="text-sm font-medium text-slate-800">{item.title}</P>
                      <P className="mt-0.5 text-sm leading-relaxed text-slate-600">{item.body}</P>
                      <P className="mt-1 text-xs text-slate-400">
                        {formatRelativeTime(item.created_at)}
                        {/*
                          Only mentioned when there is something to say. Saying
                          "emailed" on every row is noise; saying nothing when
                          the email was refused is how "I never got it" becomes
                          unanswerable.
                        */}
                        {EMAIL_NOTE[item.email_state] && (
                          <Span
                            className={
                              item.email_state === "failed" ? "text-rose-500" : undefined
                            }
                          >
                            {" · "}
                            {EMAIL_NOTE[item.email_state]}
                          </Span>
                        )}
                      </P>
                    </Div>
                    {!item.read_at && (
                      <Span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary-600" aria-label="Unread" />
                    )}
                  </Div>
                );

                return item.link ? (
                  <Link
                    key={item.id}
                    to={item.link}
                    onClick={() => {
                      void readOne(item);
                      setOpen(false);
                    }}
                    className="block border-b border-slate-50 last:border-0 hover:bg-slate-50"
                  >
                    {body}
                  </Link>
                ) : (
                  <Button
                    key={item.id}
                    onClick={() => void readOne(item)}
                    className="block w-full border-b border-slate-50 text-left last:border-0 hover:bg-slate-50"
                  >
                    {body}
                  </Button>
                );
              })}
          </Div>

          <Div className="border-t border-slate-100 px-4 py-2">
            <Link
              to="/settings"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              Notification settings
            </Link>
          </Div>
        </Div>
        </Pressable>
        </Pressable>
      </RNModal>
    </Div>
  );
}

function BellIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <Svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <Path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <Path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </Svg>
  );
}
