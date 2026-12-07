import { saveObligation } from "./actions";

type ObligationRecord = { id: string; [key: string]: string | number | null | undefined };

export function ObligationForm({ record }: { record?: ObligationRecord }) {
  const value = (key: string) => record?.[key] ?? "";
  return <form action={saveObligation} className="record-form">
    {record && <input type="hidden" name="id" value={record.id} />}
    <label>Obligation name<input name="name" defaultValue={value("name")} required minLength={2} maxLength={180} /></label>
    <div className="form-grid">
      <label>Obligation type<select name="kind" defaultValue={value("kind") || "document_expiry"}><option value="document_expiry">Document expiry</option><option value="statutory_deadline">Statutory deadline</option><option value="tender_requirement">Tender requirement</option><option value="internal_control">Internal control</option></select></label>
      <label>Category<input name="category" defaultValue={value("category")} required placeholder="e.g. Licensing, Tax, Insurance" /></label>
    </div>
    <div className="form-grid">
      <label>Issuing authority<input name="issuing_authority" defaultValue={value("issuing_authority")} /></label>
      <label>Reference number<input name="reference_number" defaultValue={value("reference_number")} /></label>
    </div>
    <div className="form-grid">
      <label>Issue date<input type="date" name="issue_date" defaultValue={value("issue_date")} /></label>
      <label>Due date<input type="date" name="due_date" defaultValue={value("due_date")} /></label>
    </div>
    <label>Expiry date<input type="date" name="expiry_date" defaultValue={value("expiry_date")} /></label>
    <div className="form-grid">
      <label>Renewal reminder window (days)<input type="number" min="0" max="365" name="renewal_window_days" defaultValue={value("renewal_window_days") || 30} /></label>
      <label>Source verification date<input type="date" name="source_verified_at" defaultValue={value("source_verified_at")} /></label>
    </div>
    <label>Authoritative source URL<input type="url" name="source_url" defaultValue={value("source_url")} /></label>
    <div className="form-grid">
      <label>Source publication date<input type="date" name="source_published_at" defaultValue={value("source_published_at")} /></label>
      <label>Source effective date<input type="date" name="source_effective_at" defaultValue={value("source_effective_at")} /></label>
    </div>
    <label>Internal notes<textarea name="notes" rows={4} defaultValue={value("notes")} /></label>
    <div className="form-actions"><a href="/obligations" className="filter-button">Cancel</a><button className="primary-button">{record ? "Save changes" : "Create obligation"}</button></div>
  </form>;
}
