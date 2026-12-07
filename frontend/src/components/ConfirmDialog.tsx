import { Button, Dialog } from "./ui";

export function ConfirmDialog({ open, onClose, onConfirm, busy, title, description, confirmLabel = "Delete" }: {
  open: boolean; onClose: () => void; onConfirm: () => void; busy?: boolean; title: string; description: string; confirmLabel?: string;
}) {
  return <Dialog open={open} onClose={onClose} title={title}>
    <p className="text-sm leading-6 text-muted-foreground">{description}</p>
    <div className="mt-6 flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" disabled={busy} onClick={onConfirm}>{busy ? "Working…" : confirmLabel}</Button></div>
  </Dialog>;
}
