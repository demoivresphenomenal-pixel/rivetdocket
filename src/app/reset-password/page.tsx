import Link from "next/link";
import { updatePassword } from "@/app/auth/actions";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  return <main className="auth-shell"><section className="auth-card"><Link className="brand auth-brand" href="/"><span className="brand-mark">R</span><span>rivet<span className="brand-light">docket</span></span></Link><div className="eyebrow">SECURE YOUR ACCOUNT</div><h1>Choose a new password</h1><p className="auth-copy">Use at least 10 characters. You&apos;ll be signed in after the password is updated.</p>{params.error && <p className="form-error">Password update failed. Check the length and recovery link.</p>}<form action={updatePassword} className="auth-form"><label>New password<input name="password" type="password" autoComplete="new-password" minLength={10} required /></label><button className="primary-button auth-submit">Update password</button></form><div className="auth-links"><Link href="/login">Back to sign in</Link></div></section></main>;
}
