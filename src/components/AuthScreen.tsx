import { useState } from "react";
import {
  Archive,
  ArrowRight,
  Database,
  Eye,
  EyeOff,
  Fingerprint,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button, Field, Input } from "@/components/ui";
import { resetPassword, signIn, signUp } from "@/lib/backend";
import { cn } from "@/lib/archidoc";
import { isPublicSignupEnabled } from "@/lib/supabase";

interface AuthScreenProps {
  onAuthenticated: () => void;
  onDemo: () => void;
}

export default function AuthScreen({ onAuthenticated, onDemo }: AuthScreenProps) {
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (mode === "reset") {
      if (!email.trim()) {
        setError("Renseignez votre adresse e-mail professionnelle.");
        return;
      }
      setBusy(true);
      try {
        await resetPassword(email.trim());
        setNotice("Si un compte correspond à cette adresse, un lien de réinitialisation vient d’être envoyé.");
        setMode("signin");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Impossible d’envoyer le lien de réinitialisation.");
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!email.trim() || !password) {
      setError("Renseignez votre e-mail et votre mot de passe.");
      return;
    }
    if (mode === "signup" && !fullName.trim()) {
      setError("Indiquez votre nom complet.");
      return;
    }
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        await signIn(email.trim(), password);
        onAuthenticated();
      } else {
        const result = await signUp(email.trim(), password, fullName.trim());
        if (result === "confirm-email") {
          setNotice("Compte créé. Vérifiez votre boîte e-mail pour confirmer votre adresse, puis connectez-vous.");
          setMode("signin");
        } else {
          onAuthenticated();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "La connexion a échoué.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-bg flex min-h-screen items-center justify-center px-4 py-10 font-sans">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-2xl shadow-slate-900/10 dark:border-slate-800 dark:bg-[#101827] lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden overflow-hidden bg-gradient-to-br from-slate-950 via-brand-950 to-brand-950 p-10 text-white lg:flex lg:flex-col">
          <div className="absolute -right-20 -top-24 h-80 w-80 rounded-full border-[50px] border-white/[0.035]" />
          <div className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-brand-400/10 blur-3xl" />
          <div className="relative flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 via-brand-400 to-brand-500 shadow-lg shadow-brand-950/50">
              <Archive size={24} />
            </span>
            <div>
              <p className="font-display text-xl font-bold">ArchiDoc</p>
              <p className="text-[11px] text-slate-400">GED & gestion des contrats</p>
            </div>
          </div>
          <div className="relative mt-auto">
            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight">Vos archives et vos engagements, sous contrôle.</h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              Archivage probant, échéances contractuelles, habilitations par service et traçabilité complète des accès.
            </p>
            <div className="mt-8 space-y-3">
              {[
                { icon: ShieldCheck, title: "Accès cloisonnés", text: "Rôle, service et confidentialité appliqués par la base." },
                { icon: Fingerprint, title: "Intégrité vérifiable", text: "Empreinte SHA-256 calculée sur chaque fichier versé." },
                { icon: Database, title: "Stockage privé", text: "Documents conservés dans un espace chiffré, hors du navigateur." },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.035] p-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-400/15 text-brand-300"><item.icon size={17} /></span>
                  <div>
                    <p className="text-xs font-semibold">{item.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="relative mt-8 text-[10px] text-slate-600">Conformité visée : NF Z42-013 / ISO 14641 · ISO 15489 · ISO 27001</p>
        </section>

        <section className="p-6 sm:p-10">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-500 text-black"><Archive size={22} /></span>
            <div>
              <p className="font-display text-lg font-bold text-slate-900 dark:text-white">ArchiDoc</p>
              <p className="text-[11px] text-slate-400">Espace sécurisé</p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
            <Database size={11} /> Backend Supabase connecté
          </div>
          <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {mode === "signin" ? "Connexion à votre espace" : mode === "signup" ? "Créer votre accès" : "Réinitialiser le mot de passe"}
          </h2>
          <p className="mt-1.5 text-[13px] text-slate-500 dark:text-slate-400">
            {mode === "signin"
              ? "Utilisez vos identifiants professionnels."
              : mode === "signup"
                ? "Le premier compte créé devient administrateur."
                : "Recevez un lien de réinitialisation par e-mail."}
          </p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            {mode === "signup" && (
              <Field label="Nom complet" required>
                <div className="relative">
                  <UserRound size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} className="pl-10" placeholder="Ex. : Salifou Diawara" autoComplete="name" />
                </div>
              </Field>
            )}
            <Field label="Adresse e-mail" required>
              <div className="relative">
                <Mail size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-10" placeholder="prenom.nom@entreprise.gn" autoComplete="email" />
              </div>
            </Field>
            {mode !== "reset" && (
              <Field label="Mot de passe" required hint={mode === "signup" ? "8 caractères minimum" : undefined}>
                <div className="relative">
                  <LockKeyhole size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 pr-11"
                    placeholder="••••••••"
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}>
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </Field>
            )}

            {mode === "signin" && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => { setMode("reset"); setError(""); setNotice(""); }}
                  className="text-[11.5px] font-semibold text-brand-700 hover:underline dark:text-brand-300"
                >
                  Mot de passe oublié ?
                </button>
              </div>
            )}

            {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11.5px] text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
            {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[11.5px] text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">{notice}</p>}

            <Button type="submit" variant="primary" className="w-full" disabled={busy}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
              {mode === "signin" ? "Se connecter" : mode === "signup" ? "Créer le compte" : "Envoyer le lien"}
            </Button>

            {mode === "reset" && (
              <button
                type="button"
                onClick={() => { setMode("signin"); setError(""); setNotice(""); }}
                className="w-full text-center text-[12px] font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Retour à la connexion
              </button>
            )}
          </form>

          {isPublicSignupEnabled ? (
            <div className="mt-5 text-center text-[12px] text-slate-500">
              {mode === "signin" ? "Première connexion ?" : "Vous avez déjà un accès ?"}{" "}
              <button type="button" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); setNotice(""); }} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
                {mode === "signin" ? "Créer un compte" : "Se connecter"}
              </button>
            </div>
          ) : (
            <p className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center text-[11.5px] leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
              Les accès sont créés par un administrateur. Contactez votre référent ArchiDoc.
            </p>
          )}

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-[10px] uppercase tracking-wider text-slate-400">ou</span>
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <button type="button" onClick={onDemo} className={cn("flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:border-brand-300 hover:bg-brand-50/50 hover:text-brand-800 dark:border-slate-700 dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-400/10")}>
            Explorer la démonstration locale
          </button>
          <p className="mt-3 text-center text-[10px] leading-relaxed text-slate-400">
            Le mode démonstration conserve les données dans ce navigateur, sans backend.
          </p>
        </section>
      </div>
    </div>
  );
}