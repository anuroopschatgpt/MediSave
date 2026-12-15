"use client";

import * as React from "react";
import { toast } from "sonner";
import { Loader2, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/client/api";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

// ─── Shared: post-visit review dialog (used by AccountPage + BookingDetailPage) ──

export function ReviewDialog({
  open,
  onOpenChange,
  reference,
  agencyName,
  onSubmitted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reference: string;
  agencyName?: string;
  onSubmitted?: () => void;
}) {
  const [rating, setRating] = React.useState(0);
  const [hover, setHover] = React.useState(0);
  const [title, setTitle] = React.useState("");
  const [comment, setComment] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  function reset() {
    setRating(0);
    setHover(0);
    setTitle("");
    setComment("");
  }

  async function submit() {
    if (rating < 1) {
      toast.error("Please select a star rating first.");
      return;
    }
    setLoading(true);
    try {
      await api.post("/api/reviews", { bookingRef: reference, rating, title: title.trim() || undefined, comment: comment.trim() || undefined });
      toast.success("Thanks for rating your experience!");
      onOpenChange(false);
      reset();
      onSubmitted?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not submit your review.");
    } finally {
      setLoading(false);
    }
  }

  const active = hover || rating;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!loading) onOpenChange(v);
      }}
    >
      <DialogContent className="max-w-md rounded-2xl p-0 sm:rounded-2xl">
        <DialogHeader className="px-5 pt-5 sm:px-6 sm:pt-6">
          <DialogTitle className="navy-heading text-lg">Rate your experience</DialogTitle>
          <DialogDescription>
            {agencyName ? `How was your visit to ${agencyName}? ` : ""}Your rating helps other members choose better.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
          <div className="flex items-center justify-center gap-2" role="radiogroup" aria-label="Star rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} star${n > 1 ? "s" : ""}`}
                onMouseEnter={() => setHover(n)}
                onMouseLeave={() => setHover(0)}
                onClick={() => setRating(n)}
                className="grid h-11 w-11 place-items-center rounded-xl transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Star className={cn("h-7 w-7 transition", n <= active ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")} />
              </button>
            ))}
          </div>
          <p className="text-center text-xs text-muted-foreground" aria-live="polite">
            {active === 0 ? "Tap a star to rate" : ["", "Poor", "Below average", "Average", "Good", "Excellent"][active]}
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="rv-title">Title (optional)</Label>
            <Input
              id="rv-title"
              placeholder="e.g. Smooth experience, saved a lot"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rv-comment">Your review (optional)</Label>
            <Textarea
              id="rv-comment"
              placeholder="Share what other members should know — staff behaviour, billing transparency, wait time…"
              rows={4}
              maxLength={1000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="rounded-xl"
            />
            <p className="text-right text-xs text-muted-foreground">{comment.length}/1000</p>
          </div>
          <p className="rounded-xl bg-secondary px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
            Please keep reviews factual and about your booking experience. Reviews about medical outcomes or advice are not
            permitted.
          </p>
        </div>
        <DialogFooter className="gap-2 border-t border-border px-5 py-4 sm:px-6">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading} className="min-h-11 flex-1 rounded-xl">
            Cancel
          </Button>
          <Button onClick={submit} disabled={loading || rating < 1} className="min-h-11 flex-1 rounded-xl">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Submitting…
              </>
            ) : (
              "Submit review"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
