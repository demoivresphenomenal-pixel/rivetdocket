import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";

type MembershipView = {
  organization_id: string;
  role: string;
  organizations: { id: string; name: string }[] | null;
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: memberships } = await supabase.from("organization_members")
    .select("organization_id, role, organizations(id,name)")
    .eq("user_id", user.id)
    .limit(1);
  if (!memberships?.length) redirect("/onboarding");

  const membership = memberships[0] as MembershipView;
  const orgId = membership.organization_id;
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const thirtyDays = new Date(now.getTime() + 30 * 86400000).toISOString().slice(0, 10);

  const [
    { count: obligationCount },
    { count: expiredCount },
    { count: dueCount },
    { data: obligations },
  ] = await Promise.all([
    supabase.from("obligations").select("*", { count: "exact", head: true }).eq("organization_id", orgId),
    supabase.from("obligations").select("*", { count: "exact", head: true })
      .eq("organization_id", orgId).or("status.eq.expired,expiry_date.lt." + today + ",due_date.lt." + today),
    supabase.from("obligations").select("*", { count: "exact", head: true })
      .eq("organization_id", orgId).or("and(expiry_date.gte."+today+",expiry_date.lte."+thirtyDays+"),and(due_date.gte."+today+",due_date.lte."+thirtyDays+")"),
    supabase.from("obligations").select("id,name,category,issuing_authority,due_date,expiry_date,status")
      .eq("organization_id", orgId).order("expiry_date", { ascending: true }).limit(6),
  ]);

  return <main className="app-shell">
    <header className="app-header">
      <Link className="brand" href="/dashboard"><span className="brand-mark">R</span><span>rivet<span className="brand-light">docket</span></span></Link>
      <div className="header-right"><span>{membership.organizations?.[0]?.name ?? "Your organisation"}</span><span className="user-email">{user.email}</span><form action={signOut}><button className="quiet-button">Sign out</button></form></div>
    </header>
    <section className="app-content">
      <div className="welcome-row"><div><div className="eyebrow">WORKSPACE OVERVIEW</div><h1>Good to see you, {user.user_metadata?.full_name?.split(" ")[0] ?? "there"}</h1><p className="subheading">Your organisation&apos;s compliance position at a glance.</p></div><Link className="primary-button" href="/obligations/new">＋ Add obligation</Link></div>
      <div className="metrics">
        <article className="metric-card"><div className="metric-top">Tracked obligations</div><div className="metric-value">{obligationCount ?? 0}</div><div className="metric-foot">In this organisation</div></article>
        <article className="metric-card"><div className="metric-top">Expiring in 30 days</div><div className="metric-value">{dueCount ?? 0}</div><div className="metric-foot">Requires renewal attention</div></article>
        <article className="metric-card"><div className="metric-top">Expired / overdue</div><div className="metric-value">{expiredCount ?? 0}</div><div className="metric-foot">Review and update records</div></article>
        <article className="metric-card"><div className="metric-top">Workspace role</div><div className="metric-value role-value">{membership.role}</div><div className="metric-foot">Access is organisation-scoped</div></article>
      </div>
      <div className="section-heading"><div><h2>Compliance register</h2><p>Live records from your organisation.</p></div><Link className="text-link" href="/obligations">Open register →</Link></div>
      <div className="panel"><div className="table-wrap"><table><thead><tr><th>OBLIGATION</th><th>CATEGORY</th><th>AUTHORITY</th><th>DEADLINE / EXPIRY</th><th>STATUS</th></tr></thead><tbody>
        {obligations?.length ? obligations.map((o) => <tr key={o.id}><td><b>{o.name}</b></td><td>{o.category}</td><td>{o.issuing_authority ?? "—"}</td><td>{o.expiry_date ?? o.due_date ?? "—"}</td><td>{o.status}</td></tr>) : <tr><td colSpan={5}>No obligations yet. <Link className="text-link" href="/obligations/new">Add your first record</Link>.</td></tr>}
      </tbody></table></div></div>
      <div className="quick-links"><Link href="/obligations">Compliance register →</Link><Link href="/documents">Documents →</Link><Link href="/tenders">Tender packs →</Link><Link href="/activity">Audit activity →</Link><Link href="/reminders">Reminder history →</Link></div>
    </section>
  </main>;
}
