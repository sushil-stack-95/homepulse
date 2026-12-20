'use client';

import { useState } from 'react';
import { Check, MessageCircle, Share2 } from 'lucide-react';

const SHARE_URL = 'https://homepulse.vibears.in';
const SHARE_TEXT =
  'HomePulse — Private, ad-free family safety, shared alarms, safe zones & one-tap SOS. Download Android APK:';

export default function ShareAppButton() {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'HomePulse — Family Safety & SOS',
          text: SHARE_TEXT,
          url: SHARE_URL,
        });
        return;
      } catch {
        // User cancelled or share sheet unavailable — fall through to copy
      }
    }

    try {
      await navigator.clipboard.writeText(`${SHARE_TEXT} ${SHARE_URL}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT} ${SHARE_URL}`)}`,
        '_blank',
        'noopener,noreferrer',
      );
    }
  }

  return (
    <div className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={handleShare}
        className="inline-flex items-center gap-2 rounded-xl border border-teal-400/40 bg-teal-500/10 px-5 py-3.5 text-sm font-semibold text-teal-100 transition hover:bg-teal-500/20"
      >
        {copied ? <Check className="h-4 w-4 text-teal-300" /> : <Share2 className="h-4 w-4" />}
        {copied ? 'Link Copied!' : 'Share App'}
      </button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT} ${SHARE_URL}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        title="Share via WhatsApp"
        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
      >
        <MessageCircle className="h-4 w-4" />
        WhatsApp
      </a>
    </div>
  );
}
