const obligations = [
  { name: "NCA practising licence", type: "Licence", authority: "National Construction Authority", due: "18 Dec 2026", status: "Due soon", tone: "amber" },
  { name: "Tax Compliance Certificate", type: "Tax", authority: "Kenya Revenue Authority", due: "04 Jan 2027", status: "Valid", tone: "green" },
  { name: "WIBA insurance policy", type: "Insurance", authority: "Insurance provider", due: "12 Jan 2027", status: "Due soon", tone: "amber" },
  { name: "Public liability cover", type: "Insurance", authority: "Insurance provider", due: "28 Jan 2027", status: "Valid", tone: "green" },
];

const nav = ["Overview", "Compliance register", "Documents", "Tender packs", "Contractors", "Activity log"];

export default function Home() {
  return (
    <main className="shell">
      <aside className="sidebar">
        <a className="brand" href="#"><span className="brand-mark">R</span><span>rivet<span className="brand-light">docket</span></span></a>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace"><span className="workspace-avatar">AC</span><span><b>Acme Contractors</b><small>Starter workspace</small></span><span className="chevron">⌄</span></div>
        <nav aria-label="Main navigation">
          {nav.map((item, i) => <a className={i === 0 ? "nav-item active" : "nav-item"} href="#" key={item}><span className="nav-icon">{["◫","▤","▧","▣","♧","◷"][i]}</span>{item}{i === 1 && <span className="nav-count">4</span>}</a>)}
        </nav>
        <div className="sidebar-bottom"><div className="help-card"><b>Need a hand?</b><p>Learn how to keep your compliance records up to date.</p><a href="#">Visit help centre ↗</a></div><div className="profile"><div className="profile-avatar">CO</div><span><b>Collins Omondi</b><small>Workspace admin</small></span><span className="chevron">···</span></div></div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>Overview</b></div><div className="top-actions"><span className="demo-pill">DEMO DATA</span><button className="icon-button" aria-label="Notifications">♧</button><div className="top-avatar">CO</div></div></header>
        <div className="content">
          <div className="welcome-row"><div><div className="eyebrow">MONDAY, 7 DECEMBER 2026</div><h1>Good morning, Collins</h1><p className="subheading">Here’s the current compliance position for your workspace.</p></div><button className="primary-button">＋ Add obligation</button></div>
          <div className="notice"><span className="notice-icon">i</span><span><b>Preview workspace</b> — figures below are illustrative sample data. Connect your workspace to begin tracking real obligations.</span><button aria-label="Dismiss">×</button></div>
          <div className="metrics">
            <article className="metric-card"><div className="metric-top"><span>Tracked obligations</span><span className="metric-symbol blue">▤</span></div><div className="metric-value">24</div><div className="metric-foot">Across 6 compliance categories</div></article>
            <article className="metric-card"><div className="metric-top"><span>Compliant</span><span className="metric-symbol green">✓</span></div><div className="metric-value">18 <small>of 24</small></div><div className="metric-foot"><span className="green-text">75%</span> currently in good standing</div></article>
            <article className="metric-card"><div className="metric-top"><span>Due in 30 days</span><span className="metric-symbol amber">◷</span></div><div className="metric-value">4</div><div className="metric-foot">Renewals requiring attention</div></article>
            <article className="metric-card"><div className="metric-top"><span>Expired / overdue</span><span className="metric-symbol red">!</span></div><div className="metric-value">2</div><div className="metric-foot"><span className="red-text">Action required</span> to restore compliance</div></article>
          </div>
          <div className="section-heading"><div><h2>Compliance overview</h2><p>Monitor important obligations and upcoming renewals.</p></div><a href="#" className="text-link">View register →</a></div>
          <div className="panel">
            <div className="panel-header"><div><h3>Upcoming obligations</h3><p>Your next compliance deadlines</p></div><button className="filter-button">Next 30 days⌄</button></div>
            <div className="table-wrap"><table><thead><tr><th>OBLIGATION</th><th>CATEGORY</th><th>ISSUING AUTHORITY</th><th>DUE DATE</th><th>STATUS</th><th></th></tr></thead><tbody>{obligations.map((o)=><tr key={o.name}><td><b>{o.name}</b></td><td>{o.type}</td><td>{o.authority}</td><td>{o.due}</td><td><span className={"status "+o.tone}><i/> {o.status}</span></td><td><button className="row-menu" aria-label={"Actions for "+o.name}>···</button></td></tr>)}</tbody></table></div>
            <div className="panel-footer"><span>Showing 4 of 24 obligations</span><a href="#">View all obligations →</a></div>
          </div>
          <div className="bottom-grid"><article className="panel small-panel"><div className="panel-header"><div><h3>Tender readiness</h3><p>Prepare documentation for your next submission.</p></div><span className="metric-symbol purple">▣</span></div><div className="empty-state"><span className="empty-icon">▧</span><b>No tender packs yet</b><p>Bring required compliance documents together in one submission-ready pack.</p><a href="#">Create a tender pack →</a></div></article><article className="panel small-panel"><div className="panel-header"><div><h3>Recent activity</h3><p>Latest workspace changes</p></div><a href="#" className="text-link">View log</a></div><div className="activity-empty"><span className="activity-dot"/> <div><b>Your activity will appear here</b><p>Document uploads, renewals and changes are recorded for traceability.</p></div></div></article></div>
          <footer>RivetDocket <span>·</span> Compliance operations, made clear. <span className="footer-right">Kenya · East Africa Time (EAT)</span></footer>
        </div>
      </section>
    </main>
  );
}
