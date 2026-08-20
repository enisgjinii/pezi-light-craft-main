import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FLAG_SRC } from "@/lib/configurator/flags";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";

const languages = [
  { id: "fr", label: "Français", flag: "fr" },
  { id: "en", label: "English", flag: "gb" },
  { id: "de", label: "Deutsch", flag: "de" },
  { id: "nl", label: "Nederlands", flag: "nl" },
  { id: "fr-CH", label: "Suisse", flag: "ch" },
] as const;

interface Props {
  compact?: boolean;
  className?: string;
}

export function LanguageSelect({ compact = false, className }: Props) {
  const { language, setLanguage, t } = useI18n();
  const activeLanguage = languages.find((item) => item.id === language) ?? languages[0];

  return (
    <Select value={language} onValueChange={(value) => setLanguage(value as typeof language)}>
      <SelectTrigger
        className={cn(
          "min-w-0 shrink-0 [&>svg]:hidden",
          compact ? "w-[5.5rem]" : "w-[9rem]",
          className,
        )}
        aria-label={t.languageLabel}
      >
        <SelectValue>
          <span className="inline-flex min-w-0 items-center gap-2">
            <img
              src={FLAG_SRC[activeLanguage.flag]}
              width="20"
              height="15"
              alt=""
              className="shrink-0 rounded-sm"
            />
            <span className="truncate">
              {compact ? activeLanguage.flag.toUpperCase() : activeLanguage.label}
            </span>
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="[&_svg]:hidden">
        {languages.map((item) => (
          <SelectItem key={item.id} value={item.id}>
            <span className="inline-flex items-center gap-2">
              <img src={FLAG_SRC[item.flag]} width="20" height="15" alt="" className="rounded-sm" />
              {item.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
