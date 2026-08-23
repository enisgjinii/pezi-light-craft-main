import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n-context";

interface Props {
  onReset: () => void;
}

export function OrderActions({ onReset }: Props) {
  const { t } = useI18n();

  return (
    <div className="grid grid-cols-1 gap-2">
      <Button
        type="button"
        variant="outline"
        className="h-auto min-h-10 border-border bg-white px-3 py-2 text-sm font-medium"
        onClick={onReset}
      >
        {t.startOver}
      </Button>
    </div>
  );
}
