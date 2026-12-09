"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Info, MessageCircle, Send } from "lucide-react";
import { AppShell, useMe } from "@/components/app/app-shell";
import { MessageBubble } from "@/components/chat/message-bubble";
import { PublicCardPanel } from "@/components/chat/side-panel";
import { HandshakeButton } from "@/components/dashboard/handshake-button";
import { Avatar } from "@/components/tp/avatar";
import { StatusBadge } from "@/components/tp/badge";
import { Button } from "@/components/tp/button";
import { Card } from "@/components/tp/card";
import { EmptyState } from "@/components/tp/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { apiFetch, errorMessage, useApi } from "@/lib/auth-client";
import { notify } from "@/lib/toast";
import type { FlagDTO, MessageDTO, PublicCard } from "@/lib/types";

function Chat({ otherId }: { otherId: string }) {
  const { me } = useMe();
  const card = useApi<{ card: PublicCard }>(`/api/users/${otherId}`);
  const msgs = useApi<{ messages: MessageDTO[] }>(`/api/messages?with=${otherId}`, [], 3000);
  const [text, setText] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const endRef = React.useRef<HTMLDivElement>(null);
  const count = msgs.data?.messages.length ?? 0;

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [count]);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const res = await apiFetch<{ message: MessageDTO }>("/api/messages", { method: "POST", json: { recipientId: otherId, body } });
      msgs.setData((d) => ({ messages: [...(d?.messages ?? []), res.message] }));
      setText("");
      setRefreshKey((k) => k + 1);
      if (res.message.flags.length > 0) {
        notify.info("Your message was flagged as possibly risky", "Both of you can see the warning. Flags are warnings, not verdicts.");
      }
    } catch (e) {
      notify.error("Message not sent", errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  async function review(flags: FlagDTO[]) {
    try {
      await Promise.all(flags.filter((f) => !f.resolved).map((f) => apiFetch(`/api/flags/${f.id}/resolve`, { method: "POST" })));
      msgs.reload();
      setRefreshKey((k) => k + 1);
      notify.success("Warning marked as read");
    } catch (e) {
      notify.error("Couldn't update the warning", errorMessage(e));
    }
  }

  const other = card.data?.card;

  return (
    <div>
      <Link href="/dashboard" className="mb-4 inline-flex items-center gap-1.5 text-base font-medium text-slate-600 hover:text-navy">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to dashboard
      </Link>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card padded={false} className="flex h-[calc(100vh-11rem)] min-h-[32rem] flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
            {other ? <Avatar name={other.name} /> : <Skeleton className="h-12 w-12 rounded-full" />}
            <div className="min-w-0 flex-1">
              {other ? (
                <>
                  <p className="truncate text-lg font-semibold text-navy">{other.name}</p>
                  <div className="mt-0.5"><StatusBadge status={other.status} risk={other.risk} /></div>
                </>
              ) : (
                <Skeleton className="h-5 w-40" />
              )}
            </div>
            <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setPanelOpen(true)} aria-label="Show their profile">
              <Info className="h-5 w-5" aria-hidden />
            </Button>
            <div className="hidden sm:block">
              <HandshakeButton otherUserId={otherId} size="sm" refreshKey={refreshKey} />
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto bg-canvas/60 px-4 py-5 sm:px-6" aria-live="polite">
            {msgs.loading ? (
              <div className="space-y-4">
                <Skeleton className="h-12 w-2/3" />
                <Skeleton className="ml-auto h-12 w-1/2" />
                <Skeleton className="h-12 w-3/5" />
              </div>
            ) : msgs.error && !msgs.data ? (
              <EmptyState icon={<MessageCircle />} title="We couldn't open this chat" hint={msgs.error} />
            ) : count === 0 ? (
              <EmptyState icon={<MessageCircle />} title="Say hello" hint="Your messages are checked for warning signs, and both of you can see any warnings." className="mt-8" />
            ) : (
              msgs.data!.messages.map((m) => <MessageBubble key={m.id} message={m} mine={m.senderId === me.id} onReview={review} />)
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-slate-100 bg-white p-3 sm:p-4">
            <div className="mb-2 sm:hidden">
              <HandshakeButton otherUserId={otherId} size="sm" variant="secondary" refreshKey={refreshKey} />
            </div>
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <label htmlFor="composer" className="sr-only">Write a message</label>
              <textarea
                id="composer"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                rows={1}
                maxLength={1500}
                placeholder="Write a message"
                className="max-h-32 min-h-[48px] flex-1 resize-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-base text-navy shadow-sm placeholder:text-slate-400 focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:ring-offset-0"
              />
              <Button type="submit" size="md" className="h-12 w-12 !px-0" loading={sending} disabled={!text.trim()} disabledReason="Write a message first." aria-label="Send message">
                {!sending && <Send className="h-5 w-5" aria-hidden />}
              </Button>
            </form>
          </div>
        </Card>

        <aside className="hidden lg:block" aria-label="Their public profile">
          <Card className="sticky top-24">{other ? <PublicCardPanel card={other} /> : <Skeleton className="h-96" />}</Card>
        </aside>
      </div>

      <Dialog open={panelOpen} onOpenChange={setPanelOpen}>
        <DialogContent side="bottom">
          <DialogTitle className="sr-only">Public profile</DialogTitle>
          <DialogDescription className="sr-only">What this person has chosen to share</DialogDescription>
          {other && <PublicCardPanel card={other} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ChatPage() {
  const params = useParams<{ userId: string }>();
  return (
    <AppShell>
      <Chat otherId={params.userId} />
    </AppShell>
  );
}
