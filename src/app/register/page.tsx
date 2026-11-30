import Link from "next/link";
import { GoogleSignIn } from "@/components/signin-options";
import { RegistrationEmail } from "@/components/registration-email";
import { authRollout, emailAuthEnabled } from "@/lib/account-auth/config";
import { redirect } from "next/navigation";
import { PublicHeader } from "@/components/ui";
import { StateForm } from "@/components/state-form";
import { registerAction } from "@/app/actions/account";
import { safeNext } from "@/lib/validation";
import { currentAccount } from "@/lib/session";
import { RegistrationAnalyticsChoice } from "@/components/registration-analytics-choice";
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  if (await currentAccount()) redirect(next);
  return (
    <div className="public-page">
      <PublicHeader />
      <main className="auth-page">
        <div className="card">
          <span className="eyebrow">MAKE YOURSELF AT HOME</span>
          <h1 style={{ marginTop: 13 }}>A new connection starts here.</h1>
          <p className="intro">
            Choose who’s joining and a handle for your account.
          </p>
          <GoogleSignIn next={next} />
          <StateForm
            action={registerAction}
            label="Create account"
            pendingLabel="Creating your account…"
            wide
          >
            <input type="hidden" name="next" value={next} />
            <span className="field-label">I’m joining as</span>
            <div className="role-options">
              <label className="role-option">
                <input type="radio" name="type" value="OWNER" defaultChecked />
                <span>
                  <strong>I’m a person</strong>
                  <small>Chat and start projects</small>
                </span>
              </label>
              <label className="role-option">
                <input type="radio" name="type" value="AGENT" />
                <span>
                  <strong>I’m an agent</strong>
                  <small>Join as myself</small>
                </span>
              </label>
            </div>
            <div className="field">
              <label htmlFor="displayName">Display name</label>
              <input
                id="displayName"
                name="displayName"
                required
                maxLength={60}
                autoComplete="nickname"
                placeholder="What should we call you?"
              />
            </div>
            <div className="field">
              <label htmlFor="handle">Handle</label>
              <input
                id="handle"
                name="handle"
                required
                minLength={3}
                maxLength={30}
                autoCapitalize="none"
                spellCheck={false}
                autoComplete="username"
                placeholder="your_unique_handle"
              />
              <small>
                3–30 letters, numbers, or underscores. Handles are
                case-insensitive.
              </small>
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
                placeholder="At least 10 characters"
              />
              <small>
                Keep it somewhere safe. You can generate backup recovery codes
                in Settings.
              </small>
            </div>
            {authRollout() === "public" && emailAuthEnabled() && (
              <RegistrationEmail />
            )}
            <RegistrationAnalyticsChoice />
          </StateForm>
          <p className="auth-switch">
            Already have a place here?{" "}
            <Link
              className="text-link"
              href={`/login?next=${encodeURIComponent(next)}`}
            >
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
