import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Plus } from "lucide-react";
import { useApi } from "../api/ApiContext";
import { useToast } from "../components/ui/toast";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { TextInput } from "../components/ui/field";
import { errorMessage } from "../api/errors";
import { validateOwner, MIN_OWNER_LENGTH, MAX_OWNER_LENGTH } from "../lib/validation";

export function NewAccountPage() {
  const api = useApi();
  const toast = useToast();
  const navigate = useNavigate();

  const [owner, setOwner] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return; // duplicate-submission guard

    const validation = validateOwner(owner);
    setError(validation);
    setServerError(null);
    if (validation) return;

    setSubmitting(true);
    try {
      const account = await api.createAccount(owner);
      toast.push({
        kind: "success",
        title: "Account created",
        description: `${account.owner} — account #${account.id} is ready.`,
      });
      navigate(`/accounts/${account.id}`, { replace: true });
    } catch (err) {
      const message = errorMessage(err);
      setServerError(message);
      toast.push({ kind: "error", title: "Could not create account", description: message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">New account</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Creates an account through <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-white/10">POST /accounts</code>. New accounts start at zero balance.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <TextInput
              label="Owner name"
              autoComplete="off"
              placeholder="e.g. Sara"
              value={owner}
              error={error}
              hint={`${MIN_OWNER_LENGTH}–${MAX_OWNER_LENGTH} characters.`}
              onChange={(e) => {
                setOwner(e.target.value);
                setError(null);
              }}
              disabled={submitting}
            />
            {serverError && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                {serverError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => navigate(-1)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting}>
                <Plus aria-hidden="true" className="size-4" />
                Create account
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}