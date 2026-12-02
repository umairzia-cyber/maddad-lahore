"use client";

import React, { useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import type { FormState } from "@/app/actions";
import type { ReactNode } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export function Submit({
  children,
  className = "btn btn-primary",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} style={style} disabled={pending} aria-busy={pending}>
      {pending ? "Please wait…" : children}
    </button>
  );
}

/** Wraps a server action; shows accessible ConfirmDialog instead of window.confirm() and live status feedback. */
export function ActionForm({
  action,
  children,
  className,
  id,
  encType,
  confirm,
  style,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  id?: string;
  encType?: string;
  confirm?: string;
  style?: React.CSSProperties;
}) {
  const [state, formAction] = useFormState(action, null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const confirmedRef = useRef(false);
  const formRef = useRef<HTMLFormElement | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (!confirm) return;
    if (confirmedRef.current) {
      confirmedRef.current = false;
      return;
    }
    e.preventDefault();
    setConfirmOpen(true);
  };

  return (
    <>
      <form
        ref={formRef}
        id={id}
        action={formAction}
        className={className}
        encType={encType}
        style={style}
        onSubmit={handleSubmit}
      >
        {children}
        <div aria-live="polite" role="status">
          {state?.error && <p className="msg msg-error" style={{ marginTop: 10 }}>{state.error}</p>}
          {state?.ok && <p className="msg msg-ok" style={{ marginTop: 10 }}>{state.ok}</p>}
        </div>
      </form>

      {confirm && (
        <ConfirmDialog
          open={confirmOpen}
          title="Please confirm"
          message={confirm}
          confirmLabel="Continue"
          cancelLabel="Cancel"
          destructive={/delete|cancel|ban|suspend|dispute/i.test(confirm)}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            confirmedRef.current = true;
            formRef.current?.requestSubmit();
          }}
        />
      )}
    </>
  );
}
