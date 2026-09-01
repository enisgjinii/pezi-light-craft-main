import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { unlockAdmin } from "@/lib/admin-auth";

interface Props {
  onUnlocked: () => void;
}

export function AdminLogin({ onUnlocked }: Props) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (unlockAdmin(pin)) {
      setError(null);
      onUnlocked();
      return;
    }
    setError("Incorrect PIN.");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#fcf9f5] p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-xl border bg-white p-6 shadow-sm"
      >
        <div>
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-[#c47a45]">
            Pezi admin
          </p>
          <h1 className="mt-1 text-xl font-semibold">Sign in</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter the admin PIN to edit site copy. No account or database — your edits are saved
            in this browser.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="admin-pin">PIN</Label>
          <Input
            id="admin-pin"
            type="password"
            autoComplete="current-password"
            value={pin}
            onChange={(event) => setPin(event.target.value)}
            placeholder="Admin PIN"
          />
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" className="w-full">
          Open dashboard
        </Button>
      </form>
    </div>
  );
}
