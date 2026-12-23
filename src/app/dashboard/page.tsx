import { redirect } from "next/navigation";
import Link from "next/link";
import { requireUser, withAuthenticatedUser } from "@/lib/db/authenticated";
import { ensureProfile } from "@/lib/db/profile";
import { signOut } from "@/app/auth/actions";

type DashboardData = {
  organizationName: string;
  role: string;
  obligationCount: number;
  expiredCount: number;
  dueCount: number;
  obligations: Array<{
    id: string; name: string; category: string; issuing_authority: string | null;
    due_date: string | null; expiry_date: string | null; status: string;
  }>;
};

export default async function DashboardPage() {
  const user = await requireUser();
  if (!user) redirect("/login");

  const dashboard = await withAuthenticatedUser(async (client, currentUser): Promise<DashboardData | null> => {
    await ensureProfile(client, currentUser);
    const memberships = await client.query<{
      organization_id: string; role: string; organization_name: string;
    }>(
      `SELECT m.organization_id, m.role, o.name AS organization_name
       FROM public.organization_members m
       JOIN public.organizations o ON o.id = m.organization_id
       WHERE m.user_id = $1
       ORDER BY m.joined_at ASC, m.organization_id ASC`,
      [currentUser.id],
    );

    if (memberships.rows.length === 0) return null;
    if (memberships.rows.length > 1) {
      throw new Error("Multiple workspace memberships exist; explicit active-workspace selection is required.");
    }
    const membership = memberships.rows[0];
    const counts = await client.query<{ total: string; expired: string; due: string }>(
      `SELECT
        count(*)::text AS total,
        count(*) FILTER (WHERE status = 'expired' OR expiry_date < CURRENT_DATE OR due_date < CURRENT_DATE)::text AS expired,
        count(*) FILTER (
          WHERE (expiry_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 30)
             OR (due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 30)
        )::text AS due
       FROM public.obligations WHERE organization_id = $1`,
      [membership.organization_id],
    );
    const obligations = await client.query<DashboardData["obligations"][number]>(
      `SELECT id, name, category, issuing_authority,
              due_date::text, expiry_date::text, status
       FROM public.obligations
       WHERE organization_id = $1
       ORDER BY COALESCE(expiry_date, due_date) ASC NULLS LAST, id ASC
       LIMIT 6`,
      [membership.organization_id],
    );
    const totals = counts.rows[0];
    return {
      organizationName: membership.organization_name,
      role: membership.role,
      obligationCount: Number(totals?.total ?? 0),
      expiredCount: Number(totals?.expired ?? 0),
      dueCount: Number(totals?.due ?? 0),
      obligations: obligations.rows,
    };
  });

  if (!dashboard) redirect("/onboarding");

  return <main className="app-shell">
    <header className="app-header">
      <Link className="brand" href="/dashboard"><span className="brand-mark">R</span><span>rivet<span className="brand-light">docket</span></span></Link>
      <div className="header-right"><span>{dashboard.organizationName}</span><span className="user-email">{user.email}</span><form action={signOut}><button className="quiet-button">Sign out</button></form></div>
    </header>
    <section className="app-content">
      <div className="welcome-row"><div><div className="eyebrow">WORKSPACE OVERVIEW</div><h1>Good to see you, {user.name.split(" ")[0] || "there"}</h1><p className="subheading">Your organisation&apos;s compliance position at a glance.</p></div><Link className="primary-button" href="/obligations/new">＋ Add obligation</Link></div>
      <div className="metrics">
        <article className="metric-card"><div className="metric-top">Tracked obligations</div><div className="metric-value">{dashboard.obligationCount}</div><div className="metric-foot">In this organisation</div></article>
        <article className="metric-card"><div className="metric-top">Expiring in 30 days</div><div className="metric-value">{dashboard.dueCount}</div><div className="metric-foot">Requires renewal attention</div></article>
        <article className="metric-card"><div className="metric-top">Expired / overdue</div><div className="metric-value">{dashboard.expiredCount}</div><div className="metric-foot">Review and update records</div></article>
        <article className="metric-card"><div className="metric-top">Workspace role</div><div className="metric-value role-value">{dashboard.role}</div><div className="metric-foot">Access is organisation-scoped</div></article>
      </div>
      <div className="section-heading"><div><h2>Compliance register</h2><p>Live records from your organisation.</p></div><Link className="text-link" href="/obligations">Open register →</Link></div>
      <div className="panel"><div className="table-wrap"><table><thead><tr><th>OBLIGATION</th><th>CATEGORY</th><th>AUTHORITY</th><th>DEADLINE / EXPIRY</th><th>STATUS</th></tr></thead><tbody>
        {dashboard.obligations.length ? dashboard.obligations.map((o) => <tr key={o.id}><td><b>{o.name}</b></td><td>{o.category}</td><td>{o.issuing_authority ?? "—"}</td><td>{o.expiry_date ?? o.due_date ?? "—"}</td><td>{o.status}</td></tr>) : <tr><td colSpan={5}>No obligations yet. <Link className="text-link" href="/obligations/new">Add your first record</Link>.</td></tr>}
      </tbody></table></div></div>
      <div className="quick-links"><Link href="/obligations">Compliance register →</Link><Link href="/documents">Documents →</Link><Link href="/tenders">Tender packs →</Link><Link href="/activity">Audit activity →</Link><Link href="/reminders">Reminder history →</Link></div>
    </section>
  </main>;
}
