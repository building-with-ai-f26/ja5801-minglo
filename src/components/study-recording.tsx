"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { startStudyReplay, studyScreen } from "@/lib/analytics/study-replay";

type Choice = "allow" | "decline" | null;
type Recorder = NonNullable<Awaited<ReturnType<typeof startStudyReplay>>>;

export function StudyRecording({
  projectId,
  accountId,
  host,
  token,
}: {
  projectId: string;
  accountId: string;
  host: string;
  token: string;
}) {
  const key = `minglo-workshop-study-v1:${accountId}:${projectId}`;
  const marker = projectId + ":" + accountId;
  const pathname = usePathname();
  const eligible = !!studyScreen(pathname, projectId);
  const [choice, setChoice] = useState<Choice>(null);
  const [ready, setReady] = useState(false);
  const [present, setPresent] = useState(false);
  const [visible, setVisible] = useState(true);
  const [status, setStatus] = useState("Starting recording…");
  const recorder = useRef<Recorder | null>(null);
  const cancel = useRef<() => void>(() => {});
  const scope = () =>
    document
      .querySelector("[data-study-workspace]")
      ?.getAttribute("data-study-workspace") === marker;

  useEffect(() => {
    function read() {
      try {
        const saved = localStorage.getItem(key);
        setChoice(saved === "allow" || saved === "decline" ? saved : null);
        if (saved !== "allow") cancel.current();
      } catch {
        setChoice(null);
      }
      setReady(true);
    }
    read();
    const storage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) read();
    };
    window.addEventListener("storage", storage);
    return () => window.removeEventListener("storage", storage);
  }, [key]);

  useEffect(() => {
    function sync() {
      const mounted = scope();
      setPresent(mounted);
      setVisible(!document.hidden);
      if (
        !mounted ||
        document.hidden ||
        !studyScreen(location.pathname, projectId)
      )
        cancel.current();
    }
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-study-workspace"],
    });
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [marker, projectId]);

  useEffect(() => {
    if (!ready || choice !== "allow" || !eligible || !present || !visible)
      return;
    let active = true;
    function screen() {
      return active && !document.hidden && scope()
        ? studyScreen(location.pathname, projectId)
        : null;
    }
    function end() {
      recorder.current?.stop();
      recorder.current = null;
      active = false;
    }
    cancel.current = end;
    setStatus("Starting recording…");
    const start = Date.now();
    void startStudyReplay(host, token, screen)
      .then((result) => {
        if (active) recorder.current = result;
        else result?.stop();
      })
      .catch(() => {
        if (active) setStatus("Recording unavailable");
      });
    const timer = window.setInterval(() => {
      if (active && recorder.current?.started())
        setStatus("Recording this workshop");
      else if (active && Date.now() - start > 12000)
        setStatus("Recording unavailable");
    }, 750);
    // pagehide covers full navigations. The outgoing payload guard independently
    // checks the current project, including SPA history and revoked membership.
    const hide = () => {
      end();
      setVisible(false);
    };
    window.addEventListener("pagehide", hide);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", hide);
      end();
    };
  }, [
    ready,
    choice,
    eligible,
    present,
    visible,
    host,
    token,
    marker,
    projectId,
  ]);

  useEffect(() => {
    if (eligible) recorder.current?.page();
  }, [pathname, eligible]);
  function choose(value: Exclude<Choice, null>) {
    if (value === "decline") cancel.current();
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Remember for this visit. */
    }
    setChoice(value);
  }
  if (!ready || !eligible || !present || choice === "decline") return null;
  return (
    <aside className="project-study-consent" aria-label="Workshop recording">
      {choice === "allow" ? (
        <>
          <span role="status">{status}</span>
          <button
            className="button secondary small"
            onClick={() => choose("decline")}
          >
            Stop recording
          </button>
        </>
      ) : (
        <>
          <h2>Help us improve Projects?</h2>
          <p>
            Allow PostHog to record which screens and controls you use in this
            test workspace. What you type and what teammates write stays hidden.
            You can stop at any time.
          </p>
          <div className="inline">
            <button
              className="button secondary"
              onClick={() => choose("allow")}
            >
              Allow recording
            </button>
            <button
              className="button secondary"
              onClick={() => choose("decline")}
            >
              No thanks
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
