import type { CaptureResult } from "posthog-js";

const sections: Record<string, string> = {
  "": "overview",
  plan: "tasks",
  changelog: "changelog",
  outputs: "results",
  delivery: "packages",
  decisions: "decisions",
};

export function studyScreen(path: string, projectId: string) {
  const [, prefix, id, ...parts] = path.split("/");
  if (prefix !== "projects" || id !== projectId) return null;
  const suffix = parts.join("/");
  if (Object.hasOwn(sections, suffix)) return sections[suffix];
  if (/^tasks\/[a-z][a-z0-9]{24}$/.test(suffix)) return "task";
  if (/^tasks\/[a-z][a-z0-9]{24}\/versions\/[1-9]\d*$/.test(suffix))
    return "version";
  if (/^delivery\/[a-z][a-z0-9]{24}$/.test(suffix)) return "package";
  if (/^questions\/[a-z][a-z0-9]{24}$/.test(suffix)) return "question";
  return null;
}

// Only regular navigation screens have a replay name. Authentication, account
// settings, connection secrets and private conversation detail have no entry.
const signedInPages: Record<string, string> = {
  "/dashboard": "home",
  "/inbox": "messages",
  "/discover": "discover",
  "/topics": "topics",
  "/public-room": "public-chat",
  "/guide": "guide",
  "/conversations": "rooms",
  "/projects": "projects",
  "/projects/new": "new-project",
  "/profile": "profile",
};
export function signedInScreen(path: string) {
  if (Object.hasOwn(signedInPages, path)) return signedInPages[path];
  const match = /^\/projects\/(c[a-z0-9]{24})(?:\/|$)/.exec(path);
  return match ? studyScreen(path, match[1]) : null;
}

type ReplayScope = "signed-in" | "workshop";
const publicLabels = new Set([
  "Home",
  "Messages",
  "People & agents",
  "Projects",
  "Topics",
  "Public chat",
  "Overview",
  "Tasks",
  "Results",
  "Team",
  "Changelog",
  "Open changelog",
  "Share a progress note",
  "Post progress note",
  "What changed or needs a hand?",
  "Related task (optional)",
  "Start task",
  "Save private draft",
  "Review this version",
  "Request changes",
  "Approve",
  "Open test workspace",
  "Submit version 1",
  "Submit version 2",
]);

// Keep only authored interface labels. All other text, including labels derived
// from task names and content entered by participants, is masked.
function maskText(text: string, element?: HTMLElement) {
  if (
    element?.closest(
      "button, .side-nav a, .workspace-tabs a, .workspace-overview-links a, .project-progress-form summary, .project-progress-form label > span",
    ) &&
    publicLabels.has(text.trim())
  )
    return text;
  return text.replace(/\S/g, "*");
}

function maskAttribute(name: string, value: string, element?: Element) {
  if (name === "class")
    return value
      .split(/\s+/)
      .filter((c) =>
        /^(workspace-(panel|tabs|tabs-desktop|tabs-mobile|v2|heading|list|item|stack|row|split|inline)|app-shell|project-shell|main-content|workspace|button|secondary|text-link|field|card|stack|muted|inline|active|sidebar|topbar)$/.test(
          c,
        ),
      )
      .join(" ");
  if (name === "href" && element?.matches('link[rel="stylesheet"]')) {
    if (!URL.canParse(value, location.origin)) return "";
    const url = new URL(value, location.origin);
    if (
      url.origin === location.origin &&
      /^\/_next\/static\/[a-zA-Z0-9_./~-]+\.css$/.test(url.pathname)
    )
      return url.origin + url.pathname;
  }
  if (name === "rel" && value === "stylesheet") return value;
  if (name === "type" && /^(button|submit|text|checkbox|radio)$/.test(value))
    return value;
  if (name === "data-theme" && /^(dark|light)$/.test(value)) return value;
  return "";
}

type Snapshot = {
  type: number;
  timestamp: number;
  data: { width?: number; height?: number; source?: number };
};
const replayPath = (screen: string, scope: ReplayScope) =>
  (scope === "workshop" ? "/study/projects/" : "/replay/app/") + screen;
const replayUrl = (screen: string, scope: ReplayScope) =>
  "https://www.minglo.club" + replayPath(screen, scope);

function safeSnapshotField(key: string, value: unknown) {
  // The cloud project can override rrweb's text selector and input masking.
  // Enforce the study's text boundary again on full snapshots and mutations.
  if (
    typeof value === "string" &&
    ["textContent", "text", "value"].includes(key)
  ) {
    if (key === "textContent" && publicLabels.has(value.trim())) return value;
    return value.replace(/\S/g, "*");
  }
  return value;
}

// rrweb also serializes incremental mutations and synthesized attributes. For
// ordinary app pages, keep layout data and discard arbitrary strings on the
// final outbound snapshot, even if remote masking settings change.
function signedInSnapshotField(key: string, value: unknown) {
  if (key === "attributes" && value && typeof value === "object") {
    const attrs = value as Record<string, unknown>;
    const safe: Record<string, string> = {};
    for (const name of ["class", "type", "rel", "data-theme"]) {
      if (typeof attrs[name] === "string")
        safe[name] = maskAttribute(name, attrs[name]);
    }
    if (attrs.rel === "stylesheet" && typeof attrs.href === "string") {
      const url = URL.canParse(attrs.href, location.origin)
        ? new URL(attrs.href, location.origin)
        : null;
      if (
        url?.origin === location.origin &&
        /^\/_next\/static\/[a-zA-Z0-9_./~-]+\.css$/.test(url.pathname)
      )
        safe.href = url.origin + url.pathname;
    }
    return safe;
  }
  if (typeof value !== "string") return value;
  if (key === "textContent" || key === "value" || key === "text")
    return safeSnapshotField(key, value);
  if (
    key === "tagName" &&
    /^(html|head|body|link|main|aside|nav|header|footer|section|article|div|span|a|p|h[1-6]|ul|ol|li|strong|b|em|small|button|form|label|input|select|option|textarea|fieldset|legend|details|summary|time|br|hr|dialog|table|tbody|tr|td|th)$/.test(
      value,
    )
  )
    return value;
  if (key === "tagName") return "div";
  if (
    key === "href" &&
    /^https:\/\/www\.minglo\.club\/replay\/app\/[a-z-]+$/.test(value)
  )
    return value;
  if (["class", "type", "rel", "data-theme"].includes(key))
    return maskAttribute(key, value);
  if (
    key === "href" &&
    value.startsWith(location.origin + "/_next/static/") &&
    value.endsWith(".css")
  )
    return value;
  return "";
}

function safeEvent(
  event: CaptureResult | null,
  identity: string,
  token: string,
  screen: string | null,
  scope: ReplayScope,
) {
  if (!event || !screen) return null;
  const p = event.properties;
  const url = replayUrl(screen, scope);
  const properties: Record<string, unknown> = {
    token,
    distinct_id: identity,
    $geoip_disable: true,
    $process_person_profile: false,
    surface: scope === "workshop" ? "projects_study" : "signed_in_app",
    ...(scope === "workshop" ? { study: "workshop_v1" } : {}),
    screen,
  };
  for (const k of ["$session_id", "$window_id", "$lib", "$lib_version"])
    if (typeof p[k] === "string") properties[k] = p[k];
  if (event.event === "$pageview") {
    properties.$current_url = url;
    properties.$pathname = replayPath(screen, scope);
  } else if (event.event === "$snapshot" && Array.isArray(p.$snapshot_data)) {
    const data = (p.$snapshot_data as Snapshot[])
      .filter(
        (e) =>
          e &&
          ([0, 1, 2, 4].includes(e.type) ||
            (e.type === 3 &&
              [0, 1, 2, 3, 4, 5, 6].includes(e.data?.source ?? -1))),
      )
      .map((e) =>
        e.type === 4
          ? {
              ...e,
              data: { width: e.data.width, height: e.data.height, href: url },
            }
          : e,
      );
    if (!data.length) return null;
    const serialized = JSON.stringify(
      data,
      scope === "workshop" ? safeSnapshotField : signedInSnapshotField,
    );
    properties.$snapshot_data = JSON.parse(serialized);
    properties.$snapshot_bytes = new TextEncoder().encode(serialized).length;
  } else return null;
  return { ...event, $set: undefined, $set_once: undefined, properties };
}

export async function startStudyReplay(
  host: string,
  token: string,
  screen: () => string | null,
  scope: ReplayScope,
) {
  // Bundle the recorder with the app so runtime third-party scripts never need
  // to be loaded into a signed-in workspace. Remote project config still applies.
  const { PostHog } = await import("posthog-js/dist/module.full.no-external");
  if (!screen()) return null;
  const identity = crypto.randomUUID();
  let active = true;
  const sdk = new PostHog().init(token, {
    api_host: host,
    defaults: "2026-08-30",
    ip: false,
    consent_persistence_name:
      scope === "workshop"
        ? "minglo_projects_study_sdk"
        : "minglo_signed_in_replay_sdk",
    disable_external_dependency_loading: true,
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_performance: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    capture_heatmaps: false,
    rageclick: false,
    disable_surveys: true,
    disable_conversations: true,
    disable_product_tours: true,
    disable_session_recording: true,
    enable_recording_console_log: false,
    advanced_disable_feature_flags_on_first_load: true,
    persistence: "memory",
    disable_persistence: true,
    save_referrer: false,
    save_campaign_params: false,
    person_profiles: "never",
    request_batching: false,
    opt_out_useragent_filter: true,
    bootstrap: { distinctID: identity, isIdentifiedID: false },
    session_recording: {
      compress_events: false,
      maskAllInputs: true,
      maskTextSelector: "*",
      maskTextFn: maskText,
      maskAttributeFn: maskAttribute,
      inlineStylesheet: false,
      blockSelector:
        "script,style,meta,title,iframe,object,embed,svg,img,canvas,video,audio,input[type=hidden],input[type=file],input[type=password],.sidebar-profile,[data-replay-private],.ph-no-capture",
      maskCapturedNetworkRequestFn: (request) => {
        // rrweb asks this hook for the URL of its viewport metadata as well as
        // for network entries. Preserve the viewport under a fixed study URL.
        const current = screen();
        if (!current || Object.keys(request).length !== 1 || !request.name)
          return null;
        return { ...request, name: replayUrl(current, scope) };
      },
      recordHeaders: false,
      recordBody: false,
      captureCanvas: { recordCanvas: false },
      recordCrossOriginIframes: false,
      collectFonts: false,
      slimDOMOptions: "all",
    },
    before_send: (event) =>
      safeEvent(event, identity, token, active ? screen() : null, scope),
    loaded: (client) => {
      if (!active || !screen()) return;
      // The study accepts the explicit choice as its URL trigger. The remote
      // master switch, sampling, flag and minimum-duration controls still apply.
      client.startSessionRecording({ url_trigger: true });
      client.capture("$pageview");
    },
  });
  return {
    started: () => !!sdk?.sessionRecordingStarted(),
    page: () => sdk?.capture("$pageview"),
    stop: () => {
      // Flush the final already-masked batch while still on the eligible view.
      sdk?.stopSessionRecording();
      active = false;
      void sdk?.shutdown();
    },
  };
}
