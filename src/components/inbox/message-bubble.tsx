"use client";

import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import type { Message, MessageReaction } from "@/types";
import { quotationAttachmentPath, quotationPdfUrl } from '@/lib/quotations/document-path';
import {
  Clock,
  Check,
  CheckCheck,
  XCircle,
  FileText,
  MapPin,
  LayoutTemplate,
  ImageOff,
  CornerDownLeft,
  Sparkles,
  Download,
} from "lucide-react";
import {formatBusinessDate} from '@/lib/business-time';
import { MessageText } from "./message-text";
import { ReplyQuote } from "./reply-quote";
import { MessageReactions } from "./message-reactions";
import { InteractivePreview } from "@/components/interactive/interactive-preview";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useTranslations,useLocale } from "next-intl";

interface MessageBubbleProps {
  message: Message;
  authorLabel?: string;
  /** Pre-computed quote info for messages that reply to another. */
  reply?: { authorLabel: string; preview: string } | null;
  reactions?: MessageReaction[];
  currentUserId?: string;
  onToggleReaction?: (emoji: string) => void;
}

function StatusIcon({ status }: { status: Message["status"] }) {
  switch (status) {
    case "sending":
      return <Clock className="text-muted-foreground h-3 w-3" />;
    case "sent":
      return <Check className="text-info h-3 w-3" />;
    case "delivered":
      return <CheckCheck className="text-success h-3 w-3" />;
    case "read":
      return <CheckCheck className="h-3 w-3 text-success" />;
    case "failed":
      return <XCircle className="h-3 w-3 text-destructive" />;
    default:
      return null;
  }
}

function MediaUnavailable({
  label,
  t,
}: {
  label: string;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <div className="bg-muted/40 text-muted-foreground flex items-center gap-2 rounded-lg px-3 py-2 text-xs">
      <ImageOff className="text-muted-foreground h-4 w-4 shrink-0" />
      <span>{t("unavailable", { label })}</span>
    </div>
  );
}

function MediaImage({
  url,
  alt,
  t,
}: {
  url: string;
  alt: string;
  t: ReturnType<typeof useTranslations>;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  // Proxy URLs resolve to a blob: URL (see loadImage below), which is
  // same-origin and safe to drive a real download; a raw external URL
  // is cross-origin, where the `download` attribute is silently ignored
  // by the browser -- open it in a new tab instead.
  const isBlobSrc = src?.startsWith("blob:") ?? false;

  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    let blobUrl: string | undefined;
    const loadImage = async () => {
      setLoading(true);
      setError(false);
      if (!url.startsWith("/api/whatsapp/media/")) {
        setSrc(url);
        setLoading(false);
        return;
      }
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error("Failed to load media");
        const blob = await response.blob();
        if (disposed) return;
        blobUrl = URL.createObjectURL(blob);
        setSrc(blobUrl);
      } catch {
        if (!disposed) setError(true);
      } finally {
        if (!disposed) setLoading(false);
      }
    };
    void loadImage();
    return () => {
      disposed = true;
      controller.abort();
      // Capture the URL created by this request, rather than the empty src
      // from the render that started it. Also covers URL changes and unmounts.
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [url]);

  if (error) {
    return (
      <div className="bg-muted flex h-40 w-60 items-center justify-center rounded-lg">
        <ImageOff className="text-muted-foreground h-8 w-8" />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-muted flex h-40 w-60 items-center justify-center rounded-lg">
        <div className="border-primary h-5 w-5 animate-spin rounded-full border-2 border-t-transparent" />
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block cursor-zoom-in"
        aria-label={t("openImage")}
      >
        <img
          src={src ?? ""}
          alt={alt}
          className="max-h-64 max-w-60 rounded-lg object-cover"
          onError={() => setError(true)}
        />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex w-auto max-w-[92vw] flex-col items-start gap-3 p-2 sm:max-w-3xl">
          <DialogTitle className="sr-only">{alt}</DialogTitle>
          <img
            src={src ?? ""}
            alt={alt}
            className="max-h-[80vh] max-w-full rounded-lg object-contain"
          />
          <a
            href={src ?? ""}
            download={isBlobSrc || undefined}
            target={isBlobSrc ? undefined : "_blank"}
            rel={isBlobSrc ? undefined : "noopener noreferrer"}
            className="border-border hover:bg-muted inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" />
            {t("download")}
          </a>
        </DialogContent>
      </Dialog>
    </>
  );
}

function MessageContent({
  message,
  t,
}: {
  message: Message;
  authorLabel?: string;
  t: ReturnType<typeof useTranslations>;
}) {
  switch (message.content_type) {
    case "text":
      return (
        <p dir="auto" className="text-sm break-words whitespace-pre-wrap">
          <MessageText text={message.content_text} />
        </p>
      );

    case "image":
      return (
        <div>
          {message.media_url ? (
            <MediaImage url={message.media_url} alt="Shared image" t={t} />
          ) : (
            <MediaUnavailable label={t("photo")} t={t} />
          )}
          {message.content_text && (
            <p dir="auto" className="mt-1 text-sm break-words whitespace-pre-wrap">
              <MessageText text={message.content_text} />
            </p>
          )}
          {message.image_description && (
            <p className="text-muted-foreground mt-1 flex items-start gap-1 text-xs break-words whitespace-pre-wrap">
              <Sparkles className="mt-0.5 h-3 w-3 shrink-0" />
              <span>{message.image_description}</span>
            </p>
          )}
        </div>
      );

    case "video":
      return (
        <div>
          {message.media_url ? (
            <video
              src={message.media_url}
              preload="none"
              controls
              className="max-h-64 max-w-60 rounded-lg"
            />
          ) : (
            <MediaUnavailable label={t("video")} t={t} />
          )}
          {message.content_text && (
            <p dir="auto" className="mt-1 text-sm break-words whitespace-pre-wrap">
              <MessageText text={message.content_text} />
            </p>
          )}
        </div>
      );

    case "audio":
      return (
        <div>
          {message.media_url ? (
            <audio src={message.media_url} preload="none" controls className="max-w-60" />
          ) : (
            <MediaUnavailable label={t("audio")} t={t} />
          )}
          {message.transcript && (
            <p className="text-muted-foreground mt-1 text-sm break-words whitespace-pre-wrap">
              {message.transcript}
            </p>
          )}
        </div>
      );

    case "document": {
      if (!message.media_url) {
        return (
          <MediaUnavailable
            label={message.content_text || t("document")}
            t={t}
          />
        );
      }
      const quotationPath = quotationAttachmentPath(message.media_url);
      return (
        <a
          href={quotationPath ? quotationPdfUrl(quotationPath) : message.media_url}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-muted/50 hover:bg-muted flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
        >
          <FileText className="text-muted-foreground h-5 w-5 shrink-0" />
          <span className="truncate">
            {message.content_text || t("document")}
          </span>
        </a>
      );
    }

    case "template":
      return (
        <div>
          <span className="bg-primary/20 text-primary mb-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium">
            <LayoutTemplate className="h-3 w-3" />
            {t("template")}
          </span>
          {message.content_text && (
            <p dir="auto" className="mt-1 text-sm break-words whitespace-pre-wrap">
              <MessageText text={message.content_text} />
            </p>
          )}
        </div>
      );

    case "location": {
      const text = message.content_text || t("locationShared");
      // The webhook emits "{label}\n{mapsUrl}" (or just the URL alone) —
      // pull the map link out so it renders as a real, tappable link
      // instead of inert text.
      const lines = text.split("\n");
      const mapsUrl = lines.find((l) => l.startsWith("http"));
      const label = mapsUrl
        ? lines.filter((l) => l !== mapsUrl).join(" — ")
        : null;
      return (
        <div className="flex items-start gap-2 text-sm">
          <MapPin className="text-muted-foreground mt-0.5 h-4 w-4 shrink-0" />
          <div>
            {label && <p className="break-words">{label}</p>}
            {mapsUrl ? (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:text-primary/80 underline underline-offset-2"
              >
                {t("viewOnMap")}
              </a>
            ) : (
              <span>{text}</span>
            )}
          </div>
        </div>
      );
    }

    case "interactive": {
      // Three cases share content_type='interactive':
      //  - OUTBOUND with payload (composer / automation / Flow send after
      //    migration 035): render the buttons/list as they appear on the phone.
      //  - INBOUND tap (customer chose an option, sender_type='customer'):
      //    no payload; show the tapped option's title with a reply affordance
      //    so agents can tell it's a tap, not the customer typing.
      //  - OUTBOUND with NO payload (legacy bot/Flow sends from before
      //    migration 035 backfilled the column): show the body text plainly —
      //    it is our own message, NOT a customer tap.
      if (message.interactive_payload) {
        return <InteractivePreview payload={message.interactive_payload} />;
      }
      if (message.sender_type === "customer") {
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground inline-flex items-center gap-1 text-[10px] font-medium tracking-wide uppercase">
              <CornerDownLeft className="h-3 w-3" />
              {t("buttonReply")}
            </span>
            <p dir="auto" className="text-sm break-words whitespace-pre-wrap">
              {message.content_text || t("interactiveReply")}
            </p>
          </div>
        );
      }
      return (
        <p dir="auto" className="text-sm break-words whitespace-pre-wrap">
          {message.content_text || t("interactiveReply")}
        </p>
      );
    }

    default:
      return (
        <p dir="auto" className="text-sm break-words whitespace-pre-wrap">
          {message.content_text || t("unsupported")}
        </p>
      );
  }
}

export function MessageBubble({
  message,
  authorLabel,
  reply,
  reactions,
  currentUserId,
  onToggleReaction,
}: MessageBubbleProps) {
  const t = useTranslations("Inbox.bubble");
  const locale=useLocale();

  const isAgent =
    message.sender_type === "agent" || message.sender_type === "bot";
  const time = message.created_at && Number.isFinite(Date.parse(message.created_at))
    ? formatBusinessDate(message.created_at,locale,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}) : t("timeUnknown");

  // Row alignment + width cap are owned by <MessageActions> so its hover
  // group matches the bubble's content area, not the full row.
  return (
    <div dir="ltr" className={cn("flex flex-col", isAgent ? "items-end" : "items-start")}>
      {authorLabel && <span dir="auto" className="crm-message-author">{authorLabel}</span>}
      <div
        dir="auto"
        data-direction={isAgent ? "outgoing" : "incoming"}
        className={cn(
          "crm-message-bubble relative rounded-2xl px-3 py-2",
          isAgent
            ? "bg-primary text-primary-foreground rounded-ee-md"
            : "bg-muted text-foreground rounded-es-md"
        )}
      >
        {reply && (
          <ReplyQuote
            authorLabel={reply.authorLabel}
            preview={reply.preview}
            onPrimary={false}
          />
        )}
        <MessageContent message={message} t={t} />
        <div
          dir="ltr"
          className={cn(
            "crm-message-meta mt-1 flex items-center gap-1",
            isAgent ? "justify-end" : "justify-start"
          )}
        >
          {/* AI badge — only on replies the auto-reply bot generated
              (always outbound, so it sits on the primary fill). Lets
              agents tell an AI reply from their own / a Flow's at a
              glance. */}
          {message.ai_generated && (
            <span
              className="bg-primary-foreground/20 text-primary-foreground inline-flex items-center gap-0.5 rounded-full px-1.5 py-px text-[9px] leading-none font-semibold tracking-wide uppercase"
              title={t("aiBadgeTitle")}
            >
              <Sparkles className="h-2.5 w-2.5" />
              {t("aiBadge")}
            </span>
          )}
          <span
            className={cn(
              "text-[10px]",
              // Outbound bubbles sit on the primary fill, so the
              // timestamp must read against that (not the neutral
              // foreground) — otherwise it goes low-contrast in light
              // mode. Inbound bubbles use the muted surface.
              isAgent ? "text-primary-foreground/70" : "text-muted-foreground"
            )}
          >
            {time}
          </span>
          {isAgent && <StatusIcon status={message.status} />}
        </div>
      </div>
      {reactions && reactions.length > 0 && onToggleReaction && (
        <MessageReactions
          reactions={reactions}
          currentUserId={currentUserId}
          onToggle={onToggleReaction}
        />
      )}
    </div>
  );
}
