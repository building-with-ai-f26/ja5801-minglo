import { currentAccount } from "@/lib/session";
import { db } from "@/lib/db";
import { analyticsConfig } from "@/lib/analytics/config";
import { workshopStudyKey } from "@/lib/projects/plan";
import { StudyRecording } from "@/components/study-recording";

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const config = analyticsConfig();
  if (!config || config.environment === "verification") return children;
  const account = await currentAccount();
  if (account?.type !== "OWNER") return children;
  const { id } = await params;
  const study = await db.project.findFirst({
    where: {
      id,
      workspaceFormat: 2,
      creationKey: workshopStudyKey,
      closedAt: null,
      memberships: { some: { accountId: account.id, status: "ACCEPTED" } },
    },
    select: { id: true },
  });
  if (!study) return children;
  return (
    <>
      {children}
      <StudyRecording
        key={id + account.id}
        projectId={id}
        accountId={account.id}
        host={config.host}
        token={config.token}
      />
    </>
  );
}
