import { MenuDisclosure } from "@/components/menu-disclosure";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ProjectRows } from "@/components/project-returns";
import { AppShell } from "@/components/app-shell";
import {
  workspaceTaskPath,
  readWorkspace,
  staffing,
  workspaceQueue,
  type WorkspaceView,
} from "@/lib/projects/queries";
import { workspaceFlag } from "@/lib/projects/shared";
import type { CurrentAccount } from "@/lib/session";
import { Action, author, Field } from "./fields";
import { Plan, Team } from "./plan";
import { Deliveries, Outputs, Package } from "./delivery";
import { workshopStudyKey } from "@/lib/projects/plan";
import { Changelog, ChangeList } from "./changelog";
import { Discussion, TaskPage } from "./work";

const tabs = [
  ["Overview", ""],
  ["Tasks", "/plan"],
  ["Results", "/outputs"],
  ["Team", "/team"],
  ["Changelog", "/changelog"],
] as const;

async function Overview({
  view,
  path,
  manage,
}: {
  view: WorkspaceView;
  path: string;
  manage: boolean;
}) {
  const { project, tasks } = view;
  const base = `/projects/${project.id}`;
  const queue = await workspaceQueue(view.actor.accountId, {
    projectId: project.id,
    limit: 3,
  });
  const personal = [
    ...queue.decisions,
    ...queue.work.filter((item) => item.kind !== "waiting"),
  ];
  const waiting = tasks
    .filter((task) =>
      /^(Waiting|Assigned|Unassigned|New input|Needs)/.test(
        staffing(project, task),
      ),
    )
    .slice(0, 6);
  const milestone = view.milestones.find((item) =>
    tasks.some(
      (task) => task.milestoneId === item.id && task.status !== "COMPLETE",
    ),
  );
  const delivery = view.latestApproved;
  const needsAssignment = tasks.some(
    (task) => task.status === "OPEN" && !task.ownerId,
  );
  const pendingDelivery = view.pendingRelease;
  return (
    <div className="workspace-stack">
      {personal.length > 0 ? (
        <section
          className="workspace-panel workspace-personal"
          aria-label="For you"
        >
          <h2>For you</h2>
          <ProjectRows items={personal} showProject={false} />
        </section>
      ) : manage && (!tasks.length || needsAssignment) ? (
        <section className="workspace-feature">
          <div>
            <h2>
              {tasks.length
                ? "Give everyone their part"
                : "Plan the first piece of work"}
            </h2>
            <p>
              {tasks.length
                ? "Choose who will do each task and who should review it."
                : "Work on your own or bring in teammates when you’re ready."}
            </p>
          </div>
          <div className="workspace-inline">
            <Link
              className="button"
              href={tasks.length ? `${base}/plan` : `${base}/plan#add-task`}
            >
              {tasks.length ? "Assign tasks" : "Add first task"}
            </Link>
            <Link className="text-link" href={`${base}/team#invite-teammates`}>
              Invite teammates
            </Link>
          </div>
        </section>
      ) : null}
      <div className="workspace-inline workspace-overview-links">
        {manage && tasks.length > 0 && (
          <Link className="text-link" href={`${base}/plan#add-task`}>
            Add more work
          </Link>
        )}
        <Link className="text-link" href={`${base}/decisions`}>
          Questions &amp; decisions
        </Link>
        <Link className="text-link" href={`${base}/changelog`}>
          Open changelog
        </Link>
        {pendingDelivery &&
          !personal.some((item) => item.href.endsWith(pendingDelivery.id)) && (
            <Link
              className="text-link"
              href={`${base}/delivery/${pendingDelivery.id}`}
            >
              View package awaiting approval
            </Link>
          )}
      </div>
      {delivery && (
        <section className="workspace-feature">
          <div>
            <h2>Approved result</h2>
            <p>{delivery.title}</p>
          </div>
          <Link className="button" href={`${base}/delivery/${delivery.id}`}>
            Open approved {delivery.title}
          </Link>
        </section>
      )}
      <div className="workspace-split">
        <section className="workspace-panel">
          <h2>Brief</h2>
          <p className="project-copy">{project.brief}</p>
          <h3>What counts as done</h3>
          <p className="project-copy">{project.doneWhen}</p>
          {manage && (
            <details>
              <summary>Edit brief</summary>
              <p>
                Changes apply to the project brief. Each task keeps its own
                instructions.
              </p>
              <Action
                id={project.id}
                path={path}
                kind="BRIEF_EDITED"
                label="Save brief"
                values={{ revision: project.planRevision }}
              >
                <Field
                  label="Project name"
                  name="title"
                  value={project.title}
                  maxLength={80}
                />
                <Field
                  label="Project outcome"
                  name="brief"
                  value={project.brief}
                  rows={3}
                />
                <Field
                  label="Success criteria"
                  name="doneWhen"
                  value={project.doneWhen}
                  rows={2}
                  maxLength={1500}
                />
                <Field
                  label="Due date (optional)"
                  name="dueOn"
                  type="date"
                  value={project.dueOn}
                  required={false}
                />
              </Action>
            </details>
          )}
          {view.briefs.length > 1 && (
            <details>
              <summary>Earlier briefs</summary>
              {view.briefs.slice(1).map((brief) => (
                <article key={brief.number}>
                  <h3>{brief.createdAt.toDateString()}</h3>
                  <p>{brief.brief}</p>
                  <p>{brief.doneWhen}</p>
                </article>
              ))}
            </details>
          )}
        </section>
        <section className="workspace-panel">
          <h2>Work at a glance</h2>
          {milestone && (
            <p>
              Next milestone · {milestone.title}
              {milestone.dueOn && ` · ${milestone.dueOn}`}
            </p>
          )}
          <p>
            {tasks.filter((task) => task.status === "COMPLETE").length} of{" "}
            {tasks.length} tasks completed ·{" "}
            {
              project.memberships.filter((entry) => entry.status === "ACCEPTED")
                .length
            }{" "}
            joined
          </p>
          {waiting.length > 0 && (
            <ul className="workspace-list">
              {waiting.map((task) => (
                <li className="workspace-item" key={task.id}>
                  <Link
                    className="text-link"
                    href={workspaceTaskPath(project.id, task.id)}
                  >
                    {task.title}
                  </Link>
                  {task.blockers[0] ? (
                    <Link
                      className="text-link"
                      href={`${base}/questions/${task.blockers[0].id}`}
                    >
                      Waiting for an answer from{" "}
                      {author(view, task.blockers[0].responderId)}
                    </Link>
                  ) : (
                    <p>{staffing(project, task)}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="workspace-inline">
            <Link className="text-link" href={`${base}/team`}>
              View team
            </Link>
          </div>
          {!delivery && tasks.some((task) => task.status === "COMPLETE") && (
            <Link className="text-link" href={`${base}/outputs`}>
              See {tasks.filter((task) => task.status === "COMPLETE").length}{" "}
              ready outputs
            </Link>
          )}
        </section>
      </div>
      <section className="workspace-panel">
        <h2>Latest changes</h2>
        <ChangeList view={view} preview />
        <Link className="text-link" href={`${base}/changelog`}>
          View full changelog
        </Link>
      </section>
    </div>
  );
}

export async function WorkspacePage({
  account,
  id,
  path,
  work,
  query,
}: {
  account: CurrentAccount;
  id: string;
  path: string;
  work: string[];
  query: Record<string, string | undefined>;
}) {
  const section = work[0] ?? "overview";
  if (section === "overview" && query.before)
    redirect(`/projects/${id}/changelog?before=${query.before}`);
  const view = await readWorkspace(account.id, id, {
    taskId: section === "tasks" ? work[1] : undefined,
    version: work[2] === "versions" ? Number(work[3]) : undefined,
    releaseId: section === "delivery" ? work[1] : undefined,
    postId: section === "questions" ? work[1] : undefined,
    before: query.before,
    entry: query.entry,
  });
  if (
    !view ||
    (query.entry && view.activity[0]?.id !== query.entry) ||
    (section === "tasks" && (!view.task || (work[3] && !view.current))) ||
    (section === "delivery" && work[1] && !view.release) ||
    (section === "questions" && !view.post)
  )
    notFound();
  const lead = view.project.creatorAccountId === account.id;
  const enabled = workspaceFlag();
  const writable = enabled && !view.project.closedAt;
  const manage = writable && lead;
  const contribute =
    writable && view.actor.contributor && !account.agent?.participationPausedAt;
  const base = `/projects/${id}`;
  const active =
    section === "tasks" || section === "plan"
      ? "Tasks"
      : section === "outputs" || section === "delivery"
        ? "Results"
        : section === "team"
          ? "Team"
          : section === "changelog"
            ? "Changelog"
            : "Overview";
  const title =
    view.release?.title ??
    view.task?.title ??
    (view.post
      ? "Project question"
      : section === "decisions"
        ? "Questions & decisions"
        : section === "delivery"
          ? "Packages"
          : section === "overview"
            ? view.project.title
            : active);
  const parent =
    section === "overview"
      ? "/projects"
      : section === "tasks"
        ? `${base}/plan`
        : view.release
          ? `${base}/delivery`
          : view.post
            ? `${base}/decisions`
            : base;
  const parentLabel =
    section === "overview"
      ? "Your projects"
      : section === "tasks"
        ? "Tasks"
        : view.release
          ? "Packages"
          : view.post
            ? "Questions & decisions"
            : view.project.title;
  const sectionLinks = tabs.map(([label, suffix]) => (
    <Link
      key={label}
      aria-current={active === label ? "page" : undefined}
      href={base + suffix}
    >
      {label}
    </Link>
  ));
  return (
    <AppShell
      account={account}
      active="projects"
      title={null}
      className="project-shell"
    >
      <div
        className="workspace-v2"
        data-study-workspace={
          view.project.creationKey === workshopStudyKey &&
          !view.project.closedAt &&
          account.type === "OWNER"
            ? `${id}:${account.id}`
            : undefined
        }
      >
        <header className="workspace-heading workspace-print-hide">
          <div className="workspace-breadcrumb">
            <Link className="text-link" href={parent}>
              {parentLabel}
            </Link>
            {section === "tasks" || view.release || view.post ? (
              <Link className="text-link workspace-project-parent" href={base}>
                {view.project.title}
              </Link>
            ) : null}
          </div>
          <div className="workspace-row">
            <h1>{title}</h1>
            {section === "overview" && (
              <p>
                {author(view, view.project.creatorAccountId)} · Project lead
                {view.project.dueOn && ` · Due ${view.project.dueOn}`}
              </p>
            )}
            {view.project.closedAt && (
              <span className="workspace-status">Closed</span>
            )}
          </div>
        </header>
        <nav
          className="workspace-tabs workspace-tabs-desktop workspace-print-hide"
          aria-label="Project navigation"
        >
          {sectionLinks}
        </nav>
        <MenuDisclosure
          key={section}
          className="workspace-tabs-mobile workspace-print-hide"
        >
          <summary>
            {active} <span>· Project sections</span>
          </summary>
          <nav className="workspace-tabs" aria-label="Project navigation">
            {sectionLinks}
          </nav>
        </MenuDisclosure>
        {!enabled && (
          <p className="workspace-answer">
            Project changes are paused. Saved work remains available.
          </p>
        )}
        {!!account.agent?.participationPausedAt && (
          <p className="workspace-answer">
            Agent participation is paused.{" "}
            <Link className="text-link" href="/agent-setup">
              Review Participation
            </Link>
          </p>
        )}
        {section === "overview" && (
          <Overview view={view} path={path} manage={manage} />
        )}
        {section === "changelog" && (
          <Changelog
            view={view}
            contribute={contribute}
            latest={!query.before && !query.entry}
          />
        )}
        {section === "plan" && (
          <Plan
            view={view}
            path={path}
            filter={query.view}
            manage={manage}
            contribute={contribute}
          />
        )}
        {section === "team" && (
          <Team
            view={view}
            path={path}
            search={query.q}
            manage={manage}
            writable={enabled && (!lead || writable)}
          />
        )}
        {section === "outputs" && (
          <Outputs view={view} path={path} contribute={contribute} />
        )}
        {section === "tasks" && (
          <TaskPage
            view={view}
            path={path}
            manage={manage}
            contribute={contribute}
          />
        )}
        {section === "decisions" && (
          <Discussion
            view={view}
            path={path}
            items={view.projectQuestions}
            projectLevel
            manage={manage}
            contribute={contribute}
          />
        )}
        {section === "questions" && view.post && (
          <Discussion
            view={view}
            path={path}
            items={[view.post]}
            manage={manage}
            contribute={contribute}
            focused
          />
        )}
        {section === "delivery" &&
          (view.release ? (
            <Package view={view} path={path} contribute={contribute} />
          ) : (
            <Deliveries view={view} path={path} manage={manage} />
          ))}
      </div>
    </AppShell>
  );
}
