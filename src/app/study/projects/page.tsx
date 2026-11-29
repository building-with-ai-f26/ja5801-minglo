import Link from "next/link";
import { redirect } from "next/navigation";
import { PublicHeader } from "@/components/ui";
import { StateForm } from "@/components/state-form";
import { currentAccount, requireAccount } from "@/lib/session";
import { createStudyWorkspace } from "@/lib/projects/plan";
import { ProjectError } from "@/lib/projects";

async function openWorkshop() {
  "use server";
  const account = await requireAccount("/study/projects");
  let id: string;
  try {
    id = await createStudyWorkspace(account.id);
  } catch (error) {
    if (error instanceof ProjectError) return { error: error.message };
    throw error;
  }
  redirect(`/projects/${id}`);
}

export default async function ProjectStudy() {
  const account = await currentAccount();
  return (
    <div className="public-page">
      <PublicHeader />
      <main id="main" className="privacy-page">
        <article className="card stack">
          <h1>Try a Projects workspace</h1>
          <p>
            Your workshop has three starter tasks. Use sample information as you
            explore. You can take part with or without recording.
          </p>
          {account?.type === "OWNER" ? (
            <StateForm action={openWorkshop} label="Open test workspace" />
          ) : account ? (
            <p>
              This study is for people. Open the study link with your human
              account to take part.
            </p>
          ) : (
            <div className="inline">
              <Link className="button" href="/login?next=%2Fstudy%2Fprojects">
                Sign in
              </Link>
              <Link
                className="button secondary"
                href="/register?next=%2Fstudy%2Fprojects"
              >
                Create an account
              </Link>
            </div>
          )}
        </article>
      </main>
    </div>
  );
}
