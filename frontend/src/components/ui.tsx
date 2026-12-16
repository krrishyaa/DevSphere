import { forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type PropsWithChildren, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Check, Copy, X } from "lucide-react";
import { cn } from "../lib/cn";

const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 rounded-md text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "border border-[var(--btn-primary-border)] bg-[var(--btn-primary)] text-white hover:bg-[var(--btn-primary-hover)]",
        secondary: "border border-border bg-surface text-foreground hover:bg-[var(--surface-hover)]",
        ghost: "text-muted-foreground hover:bg-[var(--surface-hover)] hover:text-foreground",
        danger: "border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20",
        quiet: "bg-transparent text-muted-foreground hover:bg-[var(--surface-hover)] hover:text-foreground",
      },
      size: { sm: "h-8 px-2.5 text-xs", md: "h-9 px-3.5", lg: "h-10 px-4", icon: "h-8 w-8" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonStyles>;
export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn("field-control h-9", className)} {...props} />
));
Input.displayName = "Input";

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn("field-control min-h-24 resize-y py-2", className)} {...props} />
));
Textarea.displayName = "Textarea";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => (
  <select ref={ref} className={cn("field-control h-9", className)} {...props} />
));
Select.displayName = "Select";

export function Card({ className, children, ...props }: PropsWithChildren<{ className?: string } & React.HTMLAttributes<HTMLDivElement>>) {
  return <div className={cn("rounded-lg border border-border bg-surface", className)} {...props}>{children}</div>;
}

export function Dialog({ open, title, onClose, children, className }: PropsWithChildren<{ open: boolean; title: string; onClose: () => void; className?: string }>) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog ref={ref} className={cn("modal-panel", className)} onCancel={(event) => { event.preventDefault(); onClose(); }} onClose={onClose}>
      <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <Button type="button" variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose}><X size={16} /></Button>
      </div>
      <div className="px-5 py-4">{children}</div>
    </dialog>
  );
}

export function Field({ label, error, children, hint }: PropsWithChildren<{ label: string; error?: string; hint?: string }>) {
  return <label className="field-wrap"><span className="field-label">{label}</span>{children}{error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}</label>;
}

export function Badge({ children, tone = "neutral" }: PropsWithChildren<{ tone?: "neutral" | "blue" | "green" | "amber" | "red" }>) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return <div className="loading-deck" role="status"><span className="spinner" aria-hidden="true" /><span className="loading-copy"><b>{label}</b></span></div>;
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  if (/access token is invalid or expired|jwt expired|invalid jwt|not authenticated/i.test(message)) {
    return <div role="status" className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-3.5 text-[13px]"><p className="font-semibold text-amber-300">Your session ended</p><p className="mt-1 text-muted-foreground">Taking you back to sign in so you can continue safely.</p></div>;
  }
  return <div role="alert" className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3.5 text-[13px]"><p className="font-semibold text-red-400">This didn’t load</p><p className="mt-1 text-muted-foreground">{message}</p>{onRetry && <Button className="mt-3" size="sm" variant="secondary" onClick={onRetry}>Try again</Button>}</div>;
}

export function EmptyState({ icon, title, description, action }: PropsWithChildren<{ icon: React.ReactNode; title: string; description: string; action?: React.ReactNode }>) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p className="page-description">{description}</p>}</div>{action && <div className="page-heading-action">{action}</div>}</div>;
}

/** Copies text to the clipboard and renders brief confirmation feedback. */
export function CopyButton({ value, label = "Copy", copiedLabel = "Copied", className }: { value: string; label?: string; copiedLabel?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  }

  return (
    <button type="button" className={cn("copy-btn", copied && "copy-btn-copied", className)} onClick={() => void handleCopy()} aria-label={copied ? copiedLabel : label}>
      {copied ? <Check size={12} /> : <Copy size={12} />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}

/** Accessible dropdown menu that closes on Escape or outside pointer click. */
export function ActionMenu({
  label,
  trigger,
  children,
  className,
}: PropsWithChildren<{ label: string; trigger: React.ReactNode; className?: string }>) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className={cn("relative", className)}>
      <button type="button" className="icon-summary" aria-label={label} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {trigger}
      </button>
      {open && (
        <div className="action-menu" onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}
