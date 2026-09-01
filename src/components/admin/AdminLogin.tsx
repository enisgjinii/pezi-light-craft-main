import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
    setError("Wrong PIN.");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#fcf9f5] p-6">
      <form onSubmit={handleSubmit} className="w-full max-w-xs space-y-4 text-center">
        <div>
          <p className="text-sm font-semibold lowercase tracking-[0.18em] text-[#c47a45]">pezi</p>
          <h1 className="mt-3 text-lg font-medium">Admin</h1>
        </div>
        <Input
          type="password"
          autoComplete="current-password"
          value={pin}
          onChange={(event) => setPin(event.target.value)}
          placeholder="PIN"
          className="h-10 border-black/5 bg-white text-center shadow-sm"
          aria-label="Admin PIN"
        />
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
        <Button type="submit" className="w-full">
          Continue
        </Button>
      </form>
    </div>
  );
}
