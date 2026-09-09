"use client";

import { FormEvent, Suspense, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Loader2,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import toast from "react-hot-toast";

import LoginIllustration from "@/components/auth/LoginIllustration";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const safeFrom = (value: string | null) => {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) {
    return "/";
  }
  return value;
};

const LoginForm = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = useMemo(() => safeFrom(searchParams.get("from")), [searchParams]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        toast.success("Welcome back! Signed in successfully");
        router.replace(redirectTo);
        router.refresh();
        return;
      }

      if (res.status === 429) {
        const retryAfter = Number(data.retryAfter) || 0;
        const minutes = Math.max(1, Math.ceil(retryAfter / 60));
        setError(`Too many failed attempts. Try again in ${minutes} min.`);
      } else {
        setError(data.message || "Invalid username or password");
      }
    } catch {
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-[#fdfdfd] flex items-center justify-center p-4 sm:p-6 lg:p-10 selection:bg-emerald-100 selection:text-emerald-900">
      {/* Centered App Container */}
      <div className="w-full max-w-[1240px] bg-white rounded-3xl sm:rounded-[2.5rem] border border-slate-100 shadow-sm p-4 sm:p-8 lg:p-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          
          {/* Left Column: Form & Inputs */}
          <div className="w-full lg:col-span-5 flex flex-col justify-center px-2 sm:px-6 lg:px-4 py-4 sm:py-6">
            
            {/* Brand Logo Header */}
            <div className="mb-6 flex items-center gap-3">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-1.5 shadow-sm">
                <Image
                  src="/logo.png"
                  alt="Vendora Logo"
                  width={34}
                  height={34}
                  className="object-contain"
                  priority
                />
              </div>
              <span className="text-xl font-bold tracking-tight text-slate-900">Vendora</span>
            </div>

            {/* Header / Brand Welcome */}
            <div className="mb-8 text-left">
              <h1 className="text-3xl sm:text-4xl lg:text-[40px] font-extrabold tracking-tight text-slate-900 leading-tight">
                Welcome back!
              </h1>
              <p className="mt-2 text-sm sm:text-base text-slate-500 font-normal leading-relaxed">
                Simplify your store management and boost your commerce sales with{" "}
                <span className="font-semibold text-slate-700">Vendora</span>. Get started with clarity.
              </p>
            </div>

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-4" autoComplete="on">
              {/* Username Input (Pill Shaped) */}
              <div>
                <label htmlFor="username" className="sr-only">
                  Username
                </label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full h-12 sm:h-[50px] px-6 rounded-full border border-slate-300/90 bg-white text-slate-900 placeholder:text-slate-400 text-sm sm:text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all"
                  required
                />
              </div>

              {/* Password Input (Pill Shaped with Eye toggle inside) */}
              <div>
                <label htmlFor="password" className="sr-only">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-12 sm:h-[50px] pl-6 pr-13 rounded-full border border-slate-300/90 bg-white text-slate-900 placeholder:text-slate-400 text-sm sm:text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-slate-400 cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5 stroke-[1.8]" />
                    ) : (
                      <Eye className="h-5 w-5 stroke-[1.8]" />
                    )}
                  </button>
                </div>
              </div>

              {/* Forgot Password Link */}
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(true)}
                  className="text-xs sm:text-sm font-semibold text-slate-800 hover:text-black hover:underline transition-colors focus:outline-none cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Error Alert Message */}
              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-700 shadow-sm animate-in fade-in"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span className="font-medium">{error}</span>
                </div>
              ) : null}

              {/* Submit Button (Pill Shaped, Solid Black, 50px tall) */}
              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 sm:h-[50px] px-6 rounded-full bg-slate-950 text-white font-semibold text-base shadow-md hover:bg-slate-800 active:scale-[0.99] disabled:opacity-65 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 mt-3 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  "Login"
                )}
              </button>
            </form>

            {/* Bottom Register / Access Link */}
            <div className="mt-8 text-center">
              <p className="text-sm text-slate-600">
                Not a member?{" "}
                <button
                  type="button"
                  onClick={() => setRegisterModalOpen(true)}
                  className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline transition-colors focus:outline-none cursor-pointer"
                >
                  Register now
                </button>
              </p>
            </div>

            {/* Discreet Security Badge */}
            <div className="mt-8 pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-400 font-medium">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600/80" />
              <span>Protected session · 256-bit encryption</span>
            </div>
          </div>

          {/* Right Column: Zen Illustration & Commerce Showcase */}
          <div className="w-full lg:col-span-7 flex items-center justify-center">
            <LoginIllustration />
          </div>

        </div>
      </div>

      {/* Forgot Password Help Dialog */}
      <Dialog open={forgotModalOpen} onOpenChange={setForgotModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 bg-white border border-slate-200 shadow-2xl">
          <DialogHeader>
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200/60">
              <KeyRound className="h-6 w-6" />
            </div>
            <DialogTitle className="text-center text-xl font-bold text-slate-900">
              Reset Your Credentials
            </DialogTitle>
            <DialogDescription className="text-center text-sm text-slate-600 pt-2 leading-relaxed">
              Vendora Store Admin accounts are safeguarded by administrative policy. To reset your
              password or recover access, please contact your store system administrator or contact
              support at{" "}
              <span className="font-semibold text-slate-800">support@vendora.app</span>.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={() => setForgotModalOpen(false)}
              className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-all"
            >
              Understood
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Register / Request Access Dialog */}
      <Dialog open={registerModalOpen} onOpenChange={setRegisterModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 bg-white border border-slate-200 shadow-2xl">
          <DialogHeader>
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200/60">
              <UserPlus className="h-6 w-6" />
            </div>
            <DialogTitle className="text-center text-xl font-bold text-slate-900">
              Join Vendora Store Admin
            </DialogTitle>
            <DialogDescription className="text-center text-sm text-slate-600 pt-2 leading-relaxed">
              New store administrator accounts are provisioned directly by the store owner or through an
              enterprise invitation. If you need new merchant access, please ask your organization admin
              to grant your role.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={() => setRegisterModalOpen(false)}
              className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-all"
            >
              Got it
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
};

const AdminLogin = () => {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#fdfdfd] text-sm text-slate-500 font-medium">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-slate-600" />
          Loading sign-in...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
};

export default AdminLogin;
