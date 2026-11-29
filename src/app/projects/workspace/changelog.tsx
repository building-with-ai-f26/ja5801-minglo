import Link from "next/link";
import { workspaceTaskPath, type WorkspaceView } from "@/lib/projects/queries";
import { Action, author, Field } from "./fields";

const verbs: Record<string, string> = {
  PROGRESS_SHARED: "posted a progress note",
  BRIEF_EDITED: "edited the brief",
  TASK_ADDED: "added a task",
  TASK_EDITED: "edited a task",
  TASK_MOVED: "reordered the plan",
  MILESTONE_SAVED: "updated a milestone",
  DEPENDENCY_SAVED: "changed a required input",
  PROPOSED: "proposed a plan change",
  PROPOSAL_RESOLVED: "resolved a proposal",
  ASSIGNED: "updated an assignment",
  TAKEN: "started work",
  REOPENED: "reopened a task",
  SUBMITTED: "submitted a version",
  RECOMMENDED: "recommended a version",
  CHANGES_REQUESTED: "requested changes",
  TASK_APPROVED: "approved a version",
  INPUT_RESOLVED: "resolved a newer input",
  NOTE_ADDED: "shared context",
  COMMENTED: "commented",
  QUESTION_ASKED: "asked a question",
  QUESTION_ANSWERED: "answered a question",
  QUESTION_REASSIGNED: "reassigned a question",
  RELEASE_PREPARED: "prepared a package",
  RELEASE_APPROVED: "approved a package",
  RELEASE_RETURNED: "returned a package for changes",
  INVITED: "sent an invitation",
  JOINED: "joined",
  DECLINED: "declined an invitation",
  LEFT: "left the project",
  REMOVED: "removed access",
  CLOSED: "closed the project",
  APPROVED: "approved a version",
};

type Change = WorkspaceView["activity"][number];

const timestamp = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function sourceLink(view: WorkspaceView, event: Change) {
  const base = `/projects/${view.project.id}`;
  const task = view.tasks.find((item) => item.id === event.taskId);
  if (event.postId)
    return {
      href: `${base}/questions/${event.postId}`,
      label: event.kind === "COMMENTED" ? "Open comment" : "Open question",
    };
  if (task)
    return {
      href: workspaceTaskPath(
        view.project.id,
        task.id,
        event.version ?? undefined,
      ),
      label: `${task.title}${event.version ? ` · Version ${event.version}` : ""}`,
    };
  if (event.releaseId)
    return {
      href: `${base}/delivery/${event.releaseId}`,
      label: event.subject ?? "Open package",
    };
  if (event.kind === "NOTE_ADDED" && event.subject)
    return {
      href: `${base}/outputs#note-${event.subject}`,
      label: "Open shared context",
    };
  return null;
}

export function ChangeList({
  view,
  preview = false,
}: {
  view: WorkspaceView;
  preview?: boolean;
}) {
  const events = preview ? view.activity.slice(0, 3) : view.activity;
  const includeStart =
    !view.activityNext && events.length === view.activity.length;
  const base = `/projects/${view.project.id}/changelog`;
  return (
    <ol
      className="workspace-list project-changes"
      aria-label={preview ? "Latest changes" : "Project history"}
    >
      {events.map((event) => {
        const source = sourceLink(view, event);
        const membershipTarget =
          (event.kind === "INVITED" || event.kind === "REMOVED") &&
          event.subject
            ? author(view, event.subject)
            : null;
        const isNew =
          event.actorId !== view.actor.accountId &&
          (!view.visit || event.id > view.visit.seenThrough);
        return (
          <li key={event.id} className="workspace-item">
            <div className="project-change-byline">
              <span>
                <strong>{author(view, event.actorId)}</strong>{" "}
                {verbs[event.kind] ?? "updated the workspace"}
                {membershipTarget &&
                  (event.kind === "INVITED"
                    ? ` to ${membershipTarget}`
                    : ` for ${membershipTarget}`)}
              </span>
              {isNew && <span className="project-change-new">New for you</span>}
            </div>
            {event.note && (
              <p className="project-copy">
                {preview && event.note.length > 160
                  ? event.note.slice(0, 159) + "…"
                  : event.note}
              </p>
            )}
            {source && (
              <Link
                className="text-link project-change-source"
                href={source.href}
              >
                {source.label}
              </Link>
            )}
            <div className="project-change-time">
              <Link
                href={`${base}?entry=${event.id}`}
                title="Link to this change"
              >
                <time dateTime={event.createdAt.toISOString()}>
                  {timestamp.format(event.createdAt)} UTC
                </time>
              </Link>
            </div>
          </li>
        );
      })}
      {includeStart && (
        <li className="workspace-item">
          <strong>{author(view, view.project.creatorAccountId)}</strong> started
          the project
          <div className="project-change-time">
            <time dateTime={view.project.createdAt.toISOString()}>
              {timestamp.format(view.project.createdAt)} UTC
            </time>
          </div>
        </li>
      )}
    </ol>
  );
}

export function Changelog({
  view,
  contribute,
  latest,
}: {
  view: WorkspaceView;
  contribute: boolean;
  latest: boolean;
}) {
  const base = `/projects/${view.project.id}/changelog`;
  const newest = view.activity[0];
  return (
    <div className="workspace-stack">
      <section className="workspace-panel">
        <h2>Project history</h2>
        <p>Everyone who joins this project can read its updates.</p>
        {latest && contribute && (
          <details className="project-progress-form">
            <summary>Share a progress note</summary>
            <Action
              id={view.project.id}
              path={base}
              kind="PROGRESS_SHARED"
              label="Post progress note"
            >
              <Field
                label="What changed or needs a hand?"
                name="note"
                rows={3}
                maxLength={1500}
              />
              {view.tasks.length > 0 && (
                <label className="field">
                  <span>Related task (optional)</span>
                  <select name="taskId" defaultValue="">
                    <option value="">Project-wide</option>
                    {view.tasks.map((task) => (
                      <option key={task.id} value={task.id}>
                        {task.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </Action>
          </details>
        )}
        <div className="workspace-inline">
          {!latest && (
            <Link className="text-link" href={base}>
              Back to latest changes
            </Link>
          )}
          {latest &&
            newest &&
            (!view.visit || newest.id > view.visit.seenThrough) && (
              <Action
                id={view.project.id}
                path={base}
                kind="VISITED"
                label="Mark through latest as seen"
                secondary
                values={{ seenThrough: newest.id }}
              />
            )}
        </div>
        <ChangeList view={view} />
        {view.activityNext && (
          <Link
            className="text-link"
            href={`${base}?before=${view.activityNext}`}
          >
            Older changes
          </Link>
        )}
      </section>
    </div>
  );
}
