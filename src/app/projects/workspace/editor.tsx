"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  workspaceAction,
  type WorkspaceFormState,
} from "@/app/actions/workspace";
import { Difference, DocumentText } from "./document";

type Text = { body: string; note: string };
type Draft = Text & { revision: number };
type Attempt = { form: FormData; text: Text; revision: number };
const sameText = (a: Text, b: Text) => a.body === b.body && a.note === b.note;

// Back/forward can unmount an editor before its debounce fires. Keep only
// unconfirmed edits in this tab's memory, keyed to the authorized editor.
const interrupted = new Map<string, Draft>();

export function DraftEditor({
  accountId,
  projectId,
  path,
  taskId,
  revision,
  version,
  draftRevision,
  initialBody,
  initialNote,
  nextRecipient,
  blocked,
  hasSavedDraft,
  operationKey,
}: {
  accountId: string;
  projectId: string;
  path: string;
  taskId: string;
  revision: number;
  version: number;
  draftRevision: number;
  initialBody: string;
  initialNote: string;
  nextRecipient: "review" | "approval" | null;
  blocked: boolean;
  hasSavedDraft: boolean;
  operationKey: string;
}) {
  const router = useRouter();
  const key = [accountId, projectId, taskId, version].join("/");
  const initial = {
    body: initialBody,
    note: initialNote,
    revision: draftRevision,
  };
  const [text, setText] = useState<Text>(initial);
  const latest = useRef<Text>(initial);
  const saved = useRef<Draft>(initial);
  const attempt = useRef<Attempt | null>(null);
  const flight = useRef<Promise<boolean> | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmed, setConfirmed] = useState(hasSavedDraft);
  const [problem, setProblem] = useState<WorkspaceFormState>({});
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  const submittingKey = useRef(operationKey);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const recovery = interrupted.get(key);
    if (recovery && !sameText(recovery, saved.current)) {
      latest.current = recovery;
      setText(recovery);
      if (recovery.revision !== saved.current.revision) {
        setProblem({
          error:
            "A different draft was saved while you were away. Compare and copy your edits before reopening the task.",
          savedBody: saved.current.body,
          savedNote: saved.current.note,
        });
        saved.current.revision = recovery.revision;
      }
    } else interrupted.delete(key);
    setReady(true);
  }, [key]);

  const makeForm = useCallback(
    (kind: string, value: Text, base: number, token: string) => {
      const form = new FormData();
      for (const [name, field] of Object.entries({
        kind,
        editorAccount: accountId,
        taskId,
        revision,
        version,
        draftRevision: base,
        operationKey: token,
        body: value.body,
        note: value.note,
      }))
        form.set(name, String(field));
      return form;
    },
    [accountId, taskId, revision, version],
  );

  const flush = useCallback((): Promise<boolean> => {
    if (flight.current) return flight.current;
    const run = async () => {
      while (attempt.current || !sameText(saved.current, latest.current)) {
        const value = latest.current;
        const write = attempt.current ?? {
          form: makeForm(
            "DRAFT_SAVED",
            value,
            saved.current.revision,
            crypto.randomUUID(),
          ),
          text: value,
          revision: saved.current.revision + 1,
        };
        attempt.current = write;
        setSaving(true);
        try {
          const result = await workspaceAction(projectId, path, {}, write.form);
          if (result.draftRevision !== write.revision) {
            setProblem(
              result.error
                ? result
                : { error: "Couldn’t confirm the save. Try saving again." },
            );
            return false;
          }
          saved.current = { ...write.text, revision: write.revision };
          attempt.current = null;
          setConfirmed(true);
          setProblem({});
          if (sameText(latest.current, write.text)) interrupted.delete(key);
          else
            interrupted.set(key, {
              ...latest.current,
              revision: write.revision,
            });
        } catch {
          setProblem({
            error:
              "Couldn’t reach Minglo. Keep this tab open and try Save private draft again.",
          });
          return false;
        }
      }
      return true;
    };
    flight.current = run().finally(() => {
      flight.current = null;
      setSaving(false);
    });
    return flight.current;
  }, [key, makeForm, path, projectId]);

  const dirty = !sameText(text, saved.current);
  useEffect(() => {
    if (!ready || !dirty || problem.error || submitting) return;
    const timer = window.setTimeout(() => {
      void flush();
    }, 800);
    return () => window.clearTimeout(timer);
  }, [ready, dirty, text, problem.error, submitting, flush]);

  useEffect(() => {
    const signOut = (event: SubmitEvent) => {
      const form = event.target;
      if (
        !(form instanceof HTMLFormElement) ||
        !form.matches(".topbar form") ||
        (!attempt.current && sameText(latest.current, saved.current))
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      if (!busy.current)
        void flush().then((ok) => {
          if (ok) form.requestSubmit();
        });
    };
    const warn = (event: BeforeUnloadEvent) => {
      if (
        busy.current ||
        attempt.current ||
        !sameText(latest.current, saved.current)
      ) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const leave = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (!(link instanceof HTMLAnchorElement) || link.target || link.download)
        return;
      if (
        link.origin !== location.origin ||
        (link.pathname === location.pathname && link.search === location.search)
      )
        return;
      if (
        !busy.current &&
        !attempt.current &&
        sameText(latest.current, saved.current)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      if (!busy.current)
        void flush().then((ok) => {
          if (ok) location.assign(link.href);
        });
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", leave, true);
    document.addEventListener("submit", signOut, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", leave, true);
      document.removeEventListener("submit", signOut, true);
    };
  }, [flush]);

  const edit = (update: Partial<Text>) => {
    const value = { ...latest.current, ...update };
    latest.current = value;
    setText(value);
    submittingKey.current = crypto.randomUUID();
    interrupted.set(key, { ...value, revision: saved.current.revision });
  };
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy.current || blocked) return;
    busy.current = true;
    setSubmitting(true);
    try {
      if (!(await flush())) return;
      const form = makeForm(
        "SUBMITTED",
        latest.current,
        saved.current.revision,
        submittingKey.current,
      );
      const result = await workspaceAction(projectId, path, {}, form);
      if (result.submittedPath) {
        interrupted.delete(key);
        router.push(result.submittedPath);
      } else setProblem(result);
    } catch {
      setProblem({
        error:
          "Minglo couldn’t confirm submission. Retry to check this version.",
      });
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }
  return (
    <form onSubmit={submit} aria-busy={submitting}>
      <p role="status">
        {submitting
          ? "Submitting version…"
          : saving
            ? "Saving private draft…"
            : problem.error || dirty
              ? "Unsaved changes"
              : confirmed
                ? "Private draft saved. Only you can read it."
                : "Your draft stays private until you submit a version."}
      </p>
      <label className="field">
        <span>Working draft</span>
        <textarea
          name="body"
          value={text.body}
          required
          rows={10}
          maxLength={32000}
          disabled={!ready || submitting}
          onChange={(e) => edit({ body: e.target.value })}
        />
      </label>
      <label className="field">
        <span>What changed? Required when submitting</span>
        <textarea
          name="note"
          value={text.note}
          required
          rows={2}
          maxLength={1500}
          disabled={!ready || submitting}
          onChange={(e) => edit({ note: e.target.value })}
        />
      </label>
      <details>
        <summary>Preview draft</summary>
        <DocumentText body={text.body} />
      </details>
      {problem.error && (
        <p className="error" role="alert">
          {problem.error} Your text is still in the editor.
        </p>
      )}
      {problem.error && (
        <button
          type="button"
          className="button secondary"
          disabled={saving || submitting}
          onClick={() => {
            if (
              !window.confirm(
                "Discard unsaved edits in this tab and reopen the task?",
              )
            )
              return;
            interrupted.delete(key);
            attempt.current = null;
            latest.current = saved.current;
            location.reload();
          }}
        >
          Discard local edits and reopen
        </button>
      )}
      {problem.savedBody !== undefined && (
        <details>
          <summary>Compare with saved work</summary>
          <Difference
            before={problem.savedBody}
            after={text.body}
            beforeLabel="Saved work"
            afterLabel="Your text"
          />
          <p>Saved change note: {problem.savedNote || "None"}</p>
        </details>
      )}
      <div className="workspace-inline">
        <button
          className="button"
          type="submit"
          disabled={!ready || submitting || blocked}
        >
          Submit version {version + 1}
          {nextRecipient && ` for ${nextRecipient}`}
        </button>
        <button
          className="button secondary"
          type="button"
          onClick={() => void flush()}
          disabled={!ready || submitting || saving}
        >
          Save private draft
        </button>
        <small className="muted">Only you can see this draft.</small>
      </div>
    </form>
  );
}

export function DeliveryTools({ markdown }: { markdown: string }) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  return (
    <div className="workspace-inline workspace-print-hide">
      <button
        type="button"
        className="button secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(markdown);
            setCopyStatus("copied");
          } catch {
            setCopyStatus("failed");
          }
        }}
      >
        Copy package
      </button>
      <button
        type="button"
        className="button secondary"
        onClick={() => window.print()}
      >
        Print or save PDF
      </button>
      <span role="status">
        {copyStatus === "copied"
          ? "Package copied."
          : copyStatus === "failed"
            ? "Couldn’t copy. Use Download Markdown to save a copy."
            : ""}
      </span>
    </div>
  );
}
