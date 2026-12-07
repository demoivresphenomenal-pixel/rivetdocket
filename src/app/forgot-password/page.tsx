import Link from "next/link";
import { requestPasswordReset } from "@/app/auth/actions";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ message?: string; error?: string }> }) {
  const params = await searchParams;
  return <main className="auth-shell"><section className="auth-card"><Link className="brand auth-brand" href="/"><span className="brand-mark">R</span><span>rivet<span className="brand-light">docket</span></span></Link><div className="eyebrow">ACCOUNT RECOVERY</div><h1>Reset your password</h1><p className="auth-copy">Enter the email address associated with your account. If it exists, we&apos;ll send a recovery link.</p>{params.message && <p className="form-success">If an account exists for that email, a recovery link has been sent.</p>}{params.error && <p className="form-error">Enter a valid email address.</p>}<form action={requestPasswordReset} className="auth-form"><label>Email address<input name="email" type="email" autoComplete="email" required /></label><button className="primary-button auth-submit">Send recovery link</button></form><div className="auth-links"><Link href="/login">Back to sign in</Link></div></section></main>;
}
