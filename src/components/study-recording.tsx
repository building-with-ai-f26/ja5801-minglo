"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  signedInScreen,
  startStudyReplay,
  studyScreen,
} from "@/lib/analytics/study-replay";

import "./recording-consent.css";

type Choice = "allow" | "decline" | null;
type Recorder = NonNullable<Awaited<ReturnType<typeof startStudyReplay>>>;

type AccountScope = { accountId: string; host: string; token: string };

const SetRecordingAccount = createContext<
  (account: AccountScope | null) => void
>(() => {});

// Keep one recorder across client navigation, while the signed-in shell owns
// the account binding. Switching accounts remounts all consent state.
export function RecordingProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<AccountScope | null>(null);
  return (
    <SetRecordingAccount.Provider value={setAccount}>
      {children}
      {account && <StudyRecording key={account.accountId} {...account} />}
    </SetRecordingAccount.Provider>
  );
}

export function SignedInRecording({ accountId, host, token }: AccountScope) {
  const bindAccount = useContext(SetRecordingAccount);
  useEffect(() => {
    bindAccount({ accountId, host, token });
    return () => bindAccount(null);
  }, [bindAccount, accountId, host, token]);
  return null;
}

export function StudyRecording({
  projectId,
  accountId,
  host,
  token,
}: {
  projectId?: string;
  accountId: string;
  host: string;
  token: string;
}) {
  const key = projectId
    ? `minglo-workshop-study-v1:${accountId}:${projectId}`
    : `minglo-signed-in-replay-v1:${accountId}`;
  const marker = projectId + ":" + accountId;
  const pathname = usePathname();
  const screenName = (path: string) =>
    projectId ? studyScreen(path, projectId) : signedInScreen(path);
  const eligible = !!screenName(pathname);
  const [choice, setChoice] = useState<Choice>(null);
  const [ready, setReady] = useState(false);
  const [present, setPresent] = useState(false);
  const [visible, setVisible] = useState(true);
  const [status, setStatus] = useState("Starting recording…");
  const recorder = useRef<Recorder | null>(null);
  const cancel = useRef<() => void>(() => {});
  const scope = () =>
    projectId
      ? document
          .querySelector("[data-study-workspace]")
          ?.getAttribute("data-study-workspace") === marker
      : document.querySelector<HTMLElement>("[data-replay-account]")?.dataset
          .replayAccount === accountId &&
        !document.querySelector("[data-study-workspace]");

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
      if (!mounted || document.hidden || !screenName(location.pathname))
        cancel.current();
    }
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-study-workspace", "data-replay-account"],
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
        ? screenName(location.pathname)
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
    void startStudyReplay(
      host,
      token,
      screen,
      projectId ? "workshop" : "signed-in",
    )
      .then((result) => {
        if (active) recorder.current = result;
        else result?.stop();
      })
      .catch(() => {
        if (active) setStatus("Recording unavailable");
      });
    const timer = window.setInterval(() => {
      if (active && recorder.current?.started())
        setStatus(
          projectId ? "Recording this workshop" : "Recording Minglo navigation",
        );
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
    <aside
      className="recording-consent"
      aria-label={projectId ? "Workshop recording" : "Minglo recording"}
    >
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
          <h2>
            {projectId
              ? "Help us improve Projects?"
              : "Allow a recording of your visit?"}
          </h2>
          <p>
            {projectId
              ? "Allow PostHog to record which screens and controls you use in this test workspace. What you type and what teammates write stays hidden."
              : "Help improve Minglo by letting PostHog record how you navigate. Private text and inputs are masked. We remember your choice in this browser."}{" "}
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
