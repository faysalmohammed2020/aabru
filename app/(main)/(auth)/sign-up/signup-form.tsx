"use client";

import * as yup from "yup";
import { yupResolver } from "@hookform/resolvers/yup";
import { signUpSchema } from "@/validators/authValidators";
import { useForm } from "react-hook-form";
import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, User } from "lucide-react";
import { toast } from "sonner";
import { signIn } from "@/lib/auth-client";
import { sanitizeReturnUrl } from "@/lib/dashboard-route";

type SignUpValues = yup.InferType<typeof signUpSchema>;

/** 0 = empty, 1 = too short, 2 = ok, 3 = strong (8+ chars with mixed types). */
function passwordLevel(value: string) {
  if (!value) return 0;
  if (value.length < 8) return 1;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(re => re.test(value)).length;
  return kinds >= 3 || value.length >= 12 ? 3 : 2;
}
const LEVEL_TEXT = ["At least 8 characters.", "Too short — use at least 8 characters.", "Good. Add numbers or symbols to make it stronger.", "Strong password."];

const SignupForm = () => {
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();
  const search = useSearchParams() ?? new URLSearchParams();
  const returnUrl = sanitizeReturnUrl(search.get("returnUrl") || search.get("callbackUrl"));
  const signInHref = returnUrl ? `/signin?returnUrl=${encodeURIComponent(returnUrl)}` : "/signin";
  const signUpHref = returnUrl ? `/sign-up?returnUrl=${encodeURIComponent(returnUrl)}` : "/sign-up";

  const form = useForm<SignUpValues>({
    resolver: yupResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;
  const level = passwordLevel(form.watch("password") ?? "");

  const onSubmit = async (values: SignUpValues) => {
    setFormError("");
    const loadingId = toast.loading("Creating your account...");

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Registration failed");
      }

      const signInRes = await signIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
      });

      toast.dismiss(loadingId);

      if (!signInRes?.ok) {
        throw new Error(signInRes?.error || "Sign in after registration failed");
      }

      toast.success("Account created! You're now signed in.");
      router.replace(returnUrl || "/ecommerce/user/");
    } catch (err: unknown) {
      toast.dismiss(loadingId);
      const msg = (err instanceof Error ? err.message : String(err)) || "Something went wrong";
      setFormError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="aabru-auth-card">
      <nav className="aabru-auth-switch" aria-label="Account">
        <Link href={signInHref}>Sign in</Link>
        <Link href={signUpHref} aria-current="page">Create account</Link>
      </nav>

      <header className="aabru-auth-head">
        <h2>Make yourself <em>at home.</em></h2>
        <p>Create your Aabru account in less than a minute.</p>
      </header>

      <form className="aabru-auth-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <div className="aabru-auth-field">
          <label htmlFor="signup-name">Full name</label>
          <div className="aabru-auth-input">
            <User aria-hidden="true" />
            <input
              id="signup-name"
              placeholder="Your name"
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "signup-name-error" : undefined}
              {...form.register("name")}
            />
          </div>
          {errors.name && <p id="signup-name-error" className="aabru-auth-error-text">{errors.name.message}</p>}
        </div>

        <div className="aabru-auth-field">
          <label htmlFor="signup-email">Email address</label>
          <div className="aabru-auth-input">
            <Mail aria-hidden="true" />
            <input
              id="signup-email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "signup-email-error" : undefined}
              {...form.register("email")}
            />
          </div>
          {errors.email && <p id="signup-email-error" className="aabru-auth-error-text">{errors.email.message}</p>}
        </div>

        <div className="aabru-auth-field">
          <label htmlFor="signup-password">Password</label>
          <div className="aabru-auth-input">
            <Lock aria-hidden="true" />
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              placeholder="Create a password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby="signup-password-help"
              {...form.register("password")}
            />
            <button
              type="button"
              className="aabru-auth-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <div className="aabru-auth-strength" data-level={level} aria-hidden="true"><span /><span /><span /></div>
          {errors.password
            ? <p id="signup-password-help" className="aabru-auth-error-text">{errors.password.message}</p>
            : <p id="signup-password-help" className="aabru-auth-hint">{LEVEL_TEXT[level]}</p>}
        </div>

        {formError && <p className="aabru-auth-alert" role="alert"><AlertCircle size={16} aria-hidden="true" />{formError}</p>}

        <button type="submit" className="aabru-auth-submit" disabled={isSubmitting}>
          {isSubmitting
            ? <><Loader2 size={17} className="aabru-auth-spin" aria-hidden="true" />Creating account...</>
            : <>Create account <ArrowRight size={17} aria-hidden="true" /></>}
        </button>
      </form>

      <p className="aabru-auth-foot">Already have an account? <Link href={signInHref}>Sign in</Link></p>
    </div>
  );
};

export default SignupForm;
