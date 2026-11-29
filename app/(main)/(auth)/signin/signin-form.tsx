"use client";

import * as yup from "yup";
import { yupResolver } from "@hookform/resolvers/yup";
import { signInSchema } from "@/validators/authValidators";
import { useForm } from "react-hook-form";
import { signIn, useSession } from "@/lib/auth-client";
import { sanitizeReturnUrl } from "@/lib/dashboard-route";
import { useState } from "react";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";

type SignInValues = yup.InferType<typeof signInSchema>;

const SigninForm = () => {
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();
  const search = useSearchParams() ?? new URLSearchParams();
  const returnUrl = sanitizeReturnUrl(
    search.get("returnUrl") || search.get("callbackUrl"),
  );
  const signUpHref = returnUrl ? `/sign-up?returnUrl=${encodeURIComponent(returnUrl)}` : "/sign-up";
  const { status } = useSession();

  const form = useForm<SignInValues>({
    resolver: yupResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = async (values: SignInValues) => {
    setFormError("");
    const dismiss = toast.loading("Signing you in...");
    try {
      const res = await signIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
      });
      toast.dismiss(dismiss);

      if (res?.ok && !res.error) {
        toast.success("Login successful");

        // Checkout continuity has the highest priority after authentication.
        const redirectAfterLogin = sessionStorage.getItem("redirectAfterLogin");
        const pendingCheckout = sessionStorage.getItem("pendingCheckout");

        if (redirectAfterLogin === "/ecommerce/checkout" && pendingCheckout) {
          try {
            const cartItems = JSON.parse(pendingCheckout);

            if (Array.isArray(cartItems) && cartItems.length > 0) {
              // Checkout consumes this snapshot only after its idempotent
              // guest-cart sync succeeds. Clearing it here makes retries use
              // the additive cart endpoint and can multiply the quantity.
              router.replace("/ecommerce/checkout");
              router.refresh();
              return;
            }

            sessionStorage.removeItem("pendingCheckout");
            sessionStorage.removeItem("redirectAfterLogin");
          } catch {
            sessionStorage.removeItem("pendingCheckout");
            sessionStorage.removeItem("redirectAfterLogin");
          }
        }

        // Resolve the final dashboard on the server after the auth cookie is
        // committed. This avoids a client-side session race immediately after
        // credentials sign-in and lets Business Network membership participate
        // in the default route decision reliably.
        const postLoginUrl = returnUrl
          ? `/post-login?returnUrl=${encodeURIComponent(returnUrl)}`
          : "/post-login";
        router.replace(postLoginUrl);
        router.refresh();
        return;
      }

      const message =
        res?.error === "CredentialsSignin"
          ? "Invalid email or password. Please try again."
          : "Unable to sign in. Please try again in a moment.";
      setFormError(message);
      toast.error(message);
    } catch (err: unknown) {
      toast.dismiss(dismiss);
      const message =
        (err instanceof Error ? err.message : String(err)) ||
        "Something went wrong while signing in.";
      setFormError(message);
      toast.error(message);
    }
  };

  return (
    <div className="aabru-auth-card">
      <nav className="aabru-auth-switch" aria-label="Account">
        <Link href={returnUrl ? `/signin?returnUrl=${encodeURIComponent(returnUrl)}` : "/signin"} aria-current="page">Sign in</Link>
        <Link href={signUpHref}>Create account</Link>
      </nav>

      <header className="aabru-auth-head">
        <h2>Welcome <em>back.</em></h2>
        <p>Sign in to see your orders, wishlist and saved details.</p>
      </header>

      <form className="aabru-auth-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <div className="aabru-auth-field">
          <label htmlFor="signin-email">Email address</label>
          <div className="aabru-auth-input">
            <Mail aria-hidden="true" />
            <input
              id="signin-email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "signin-email-error" : undefined}
              {...form.register("email")}
            />
          </div>
          {errors.email && <p id="signin-email-error" className="aabru-auth-error-text">{errors.email.message}</p>}
        </div>

        <div className="aabru-auth-field">
          <div className="aabru-auth-label-row">
            <label htmlFor="signin-password">Password</label>
            <Link href="/forgot-password">Forgot password?</Link>
          </div>
          <div className="aabru-auth-input">
            <Lock aria-hidden="true" />
            <input
              id="signin-password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "signin-password-error" : undefined}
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
          {errors.password && <p id="signin-password-error" className="aabru-auth-error-text">{errors.password.message}</p>}
        </div>

        {formError && <p className="aabru-auth-alert" role="alert"><AlertCircle size={16} aria-hidden="true" />{formError}</p>}

        <button type="submit" className="aabru-auth-submit" disabled={status === "loading" || isSubmitting}>
          {isSubmitting
            ? <><Loader2 size={17} className="aabru-auth-spin" aria-hidden="true" />Signing in...</>
            : <>Sign in <ArrowRight size={17} aria-hidden="true" /></>}
        </button>
      </form>

      <p className="aabru-auth-foot">New to Aabru? <Link href={signUpHref}>Create an account</Link></p>
    </div>
  );
};

export default SigninForm;
