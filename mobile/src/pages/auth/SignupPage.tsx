import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate } from "@/dom/router";
import { ApiError } from "../../api/client";
import { useSession } from "../../auth/SessionContext";
import EmailDeliveryNotice from "../../components/EmailDeliveryNotice";
import { Button, Card, Input, PawIcon, StethoscopeIcon } from "../../components/ui";
import type { SignupPayload, SignupResponse } from "../../types";
import { Div, Fieldset, Form, Input as HInput, Label, Legend, P, Span, Strong } from "@/dom/dom";

type SignupRole = SignupPayload["role"];

const ROLE_OPTIONS: Array<{
  value: SignupRole;
  label: string;
  description: string;
  icon: typeof PawIcon;
}> = [
  {
    value: "owner",
    label: "Pet owner",
    // Was "Analyze photos of your pets", two lines under a notice saying
    // analysis is dogs and cats. Same fix as the landing page CTA.
    description: "Keep profiles for any pet, analyze dog and cat photos, ask the community.",
    icon: PawIcon,
  },
  {
    value: "veterinarian",
    label: "Veterinarian",
    description: "Share professional advice and reach pet owners.",
    icon: StethoscopeIcon,
  },
];

export default function SignupPage() {
  const { user, signup } = useSession();
  /*
   * Where signing up now ends.
   *
   * It used to end on the dashboard: signup returned a session and the page
   * navigated straight there. It cannot any more — an account whose address is
   * unconfirmed is refused by `/login`, so handing back a working session here
   * would be the two rules disagreeing, and the one that let people in would be
   * the one that mattered.
   */
  const [created, setCreated] = useState<SignupResponse | null>(null);

  // Admin accounts are never self-registered, so the picker is owner/vet only.
  const [role, setRole] = useState<SignupRole>("owner");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  if (created) {
    return (
      <Div className="mx-auto max-w-md">
        <Card
          title="Check your email"
          description="One more step before you can sign in."
        >
          <Div className="mt-5 space-y-4">
            <P
              className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
              role="status"
            >
              {created.detail}
            </P>
            <P className="text-sm text-slate-600">
              The link is good for two days and can be used once. We cannot sign you in until
              you have opened it — it is how we know the address is really yours, and how a
              password reset would reach you later.
            </P>
            {/* Says so plainly when this deployment writes mail to a file
                instead of sending it, because otherwise somebody waits for a
                message that was never going to arrive. */}
            <EmailDeliveryNotice what="confirmation emails" />
            <Div className="flex flex-wrap gap-2">
              <Link to="/login">
                <Button>Go to sign in</Button>
              </Link>
              <Link to="/resend-verification">
                <Button variant="secondary">Send the link again</Button>
              </Link>
            </Div>
          </Div>
        </Card>
      </Div>
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      setCreated(
        await signup({
          email: email.trim(),
          password,
          display_name: displayName.trim(),
          role,
          clinic_name:
            role === "veterinarian" && clinicName.trim() ? clinicName.trim() : undefined,
          license_number:
            role === "veterinarian" && licenseNumber.trim() ? licenseNumber.trim() : undefined,
        }),
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not create the account. Is the backend running?",
      );
      setSubmitting(false);
    }
  };

  return (
    <Div className="mx-auto max-w-md">
      <Card title="Create an account" description="Join VETeran as a pet owner or veterinarian.">
        {/*
          Repeated from the landing page, and deliberately not trusted to it.
          People arrive here from a shared link, from the header's "Get
          started", or from a redirect after trying something that needed an
          account - and none of those routes pass through the landing page at
          all. This is the last screen before an account exists, so it is the
          last place the limitation can honestly be mentioned.
        */}
        <P className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          The photo analysis and symptom checker cover <Strong>dogs and cats</Strong>. Pet profiles,
          health records, reminders, the community and the vet directory work for any animal.
        </P>

        <Form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <Fieldset>
            <Legend className="mb-1 block text-sm font-medium text-slate-700">I am a…</Legend>
            <Div className="grid grid-cols-2 gap-3">
              {ROLE_OPTIONS.map((option) => {
                const selected = role === option.value;
                const Icon = option.icon;
                return (
                  <Label
                    key={option.value}
                    className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 p-4 text-center transition-colors ${
                      selected
                        ? "border-primary-500 bg-primary-50"
                        : "border-slate-200 bg-white hover:border-primary-300"
                    }`}
                  >
                    <HInput
                      type="radio"
                      name="role"
                      value={option.value}
                      checked={selected}
                      onChange={() => setRole(option.value)}
                      className="sr-only"
                    />
                    <Icon
                      className={`h-6 w-6 ${selected ? "text-primary-600" : "text-slate-400"}`}
                    />
                    <Span className="text-sm font-semibold text-slate-800">{option.label}</Span>
                    <Span className="text-xs text-slate-500">{option.description}</Span>
                  </Label>
                );
              })}
            </Div>
          </Fieldset>

          <Input
            label="Full name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder={role === "veterinarian" ? "Dr. Jane Doe" : "Jane Doe"}
            autoComplete="name"
            maxLength={120}
            required
          />
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            hint="At least 8 characters."
            autoComplete="new-password"
            minLength={8}
            required
          />

          {role === "veterinarian" && (
            <>
              <Input
                label="Clinic name"
                value={clinicName}
                onChange={(event) => setClinicName(event.target.value)}
                placeholder="Riverside Veterinary Clinic"
                hint="Optional — shown on your profile."
                maxLength={255}
              />
              <Input
                label="License number"
                value={licenseNumber}
                onChange={(event) => setLicenseNumber(event.target.value)}
                placeholder="VET-2026-0000"
                hint="Optional — used later for professional verification."
                maxLength={64}
              />
            </>
          )}

          {error && (
            <P className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
              {error}
            </P>
          )}

          {/* Set before the account exists, so nobody is surprised by the
              "check your email" screen that follows. */}
          <EmailDeliveryNotice what="confirmation emails" />

          <Button type="submit" loading={submitting} className="w-full">
            Create account
          </Button>
        </Form>

        <P className="mt-4 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary-600 hover:text-primary-700">
            Sign in
          </Link>
        </P>
      </Card>
    </Div>
  );
}
