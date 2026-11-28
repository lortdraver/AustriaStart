import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { DEMO_ADMIN_LOGIN, DEMO_MODE } from "@/lib/config";
import { demoLogin } from "@/app/actions/auth";
import { Container, DemoBanner, btn } from "@/components/ui";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage(props: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/dashboard");
  const sp = await props.searchParams;
  return (
    <Container className="grid max-w-4xl gap-8 py-12 md:grid-cols-2">
      <div className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
        <h1 className="text-3xl font-semibold">Sign in</h1>
        <p className="mt-2 text-sm text-muted">Use the email and AustriaStart password you registered with.</p>
        <div className="mt-6"><LoginForm /></div>
        <p className="mt-6 text-center text-sm text-muted">
          New here? <Link href="/register" className="font-semibold text-ink underline">Create an account</Link>
        </p>
      </div>
      {DEMO_MODE && (
        <div className={`space-y-4 ${sp.demo ? "rounded-3xl ring-2 ring-demo ring-offset-4 ring-offset-paper" : ""}`}>
          <DemoBanner>
            Demo accounts use a fictional student, Sofia, with simulated academic records. Nothing shown for these accounts is a real university record or an official
            decision.
          </DemoBanner>
          <form action={demoLogin} className="rounded-3xl border border-line bg-surface p-6">
            <input type="hidden" name="role" value="student" />
            <p className="font-semibold">Demo student</p>
            <p className="mt-1 text-sm text-muted">Third-country Master’s student at the University of Klagenfurt, part-time job, permit renewal coming up.</p>
            <button className={`${btn.primary} mt-4`}>Enter as demo student</button>
          </form>
          <form action={demoLogin} className="rounded-3xl border border-line bg-surface p-6">
            <input type="hidden" name="role" value="ukraine" />
            <p className="font-semibold">Demo Ukrainian newcomer</p>
            <p className="mt-1 text-sm text-muted">Recently arrived, temporary protection, first semester — sees Ukraine-specific tasks.</p>
            <button className={`${btn.secondary} mt-4`}>Enter as demo Ukrainian student</button>
          </form>
          {DEMO_ADMIN_LOGIN && (
          <form action={demoLogin} className="rounded-3xl border border-line bg-surface p-6">
            <input type="hidden" name="role" value="admin" />
            <p className="font-semibold">Demo administrator</p>
            <p className="mt-1 text-sm text-muted">Review detected source changes, approve updates, manage content and sources.</p>
            <button className={`${btn.secondary} mt-4`}>Enter as demo admin</button>
          </form>
          )}
          {sp.error === "demo-missing" && <p className="text-sm text-danger">Demo accounts are missing in this database. Stop the server, run <code>npm run setup</code>, start it again and refresh this page.</p>}
        </div>
      )}
    </Container>
  );
}
