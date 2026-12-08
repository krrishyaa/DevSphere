import { forwardRef, useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type PropsWithChildren, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { cn } from "../lib/cn";

const buttonStyles = cva("inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 disabled:pointer-events-none disabled:opacity-50", {
  variants: {
    variant: {
      primary: "bg-primary text-white shadow-[0_5px_18px_rgba(83,104,255,.22)] hover:bg-primary/90",
      secondary: "border border-border bg-surface text-foreground hover:bg-surface/70",
      ghost: "text-muted-foreground hover:bg-surface hover:text-foreground",
      danger: "bg-red-500/10 text-red-400 hover:bg-red-500/20",
      quiet: "bg-transparent text-muted-foreground hover:bg-surface hover:text-foreground",
    },
    size: { sm: "h-9 px-3", md: "h-10 px-4", lg: "h-11 px-5", icon: "h-10 w-10" },
  },
  defaultVariants: { variant: "primary", size: "md" },
});

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonStyles>;
export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn("field-control h-10", className)} {...props} />
));
Input.displayName = "Input";

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn("field-control min-h-24 resize-y py-2.5", className)} {...props} />
));
Textarea.displayName = "Textarea";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => (
  <select ref={ref} className={cn("field-control h-10", className)} {...props} />
));
Select.displayName = "Select";

export function Card({ className, children, ...props }: PropsWithChildren<{ className?: string } & React.HTMLAttributes<HTMLDivElement>>) {
  return <div className={cn("rounded-2xl border border-border bg-surface shadow-soft", className)} {...props}>{children}</div>;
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
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <h2 className="text-base font-semibold">{title}</h2>
        <Button type="button" variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose}><X size={18} /></Button>
      </div>
      <div className="px-6 py-5">{children}</div>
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
  return <div className="loading-deck" role="status"><span className="loading-orbit" aria-hidden="true"><i /><i /><i /></span><span className="loading-copy"><b>{label}</b><small>One moment while the desk catches up</small></span></div>;
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  if (/access token is invalid or expired|jwt expired|invalid jwt|not authenticated/i.test(message)) {
    return <div role="status" className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-4 text-sm"><p className="font-medium text-amber-200">Your session ended</p><p className="mt-1 text-muted-foreground">Taking you back to sign in so you can continue safely.</p></div>;
  }
  return <div role="alert" className="rounded-xl border border-red-500/25 bg-red-500/5 px-4 py-4 text-sm"><p className="font-medium text-red-300">This didn’t load</p><p className="mt-1 text-muted-foreground">{message}</p>{onRetry && <Button className="mt-3" size="sm" variant="secondary" onClick={onRetry}>Try again</Button>}</div>;
}

export function EmptyState({ icon, title, description, action }: PropsWithChildren<{ icon: React.ReactNode; title: string; description: string; action?: React.ReactNode }>) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p className="page-description">{description}</p>}</div>{action && <div className="page-heading-action">{action}</div>}</div>;
}
