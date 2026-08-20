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
  const flagSize = compact ? 16 : 20;

  return (
    <Select value={language} onValueChange={(value) => setLanguage(value as typeof language)}>
      <SelectTrigger
        className={cn(
          "min-w-0 shrink-0",
          compact
            ? "h-7 w-8 justify-center gap-0 rounded-md border-border/70 px-0 shadow-sm [&>span:first-child]:flex [&>span:first-child]:w-full [&>span:first-child]:justify-center [&>span:first-child]:line-clamp-none [&>svg]:size-0 [&>svg]:min-w-0 [&>svg]:overflow-hidden [&>svg]:p-0 [&>svg]:opacity-0"
            : "h-9 w-[9rem] [&>svg]:hidden",
          className,
        )}
        aria-label={t.languageLabel}
      >
        <SelectValue>
          <span className="inline-flex items-center justify-center">
            <img
              src={FLAG_SRC[activeLanguage.flag]}
              width={flagSize}
              height={Math.round(flagSize * 0.75)}
              alt=""
              className="shrink-0 rounded-[2px]"
            />
            {!compact ? (
              <span className="ml-2 truncate">{activeLanguage.label}</span>
            ) : null}
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        className={cn(
          "[&_svg]:hidden",
          compact ? "min-w-[6.75rem] p-0.5 text-xs" : "min-w-[8rem]",
        )}
      >
        {languages.map((item) => (
          <SelectItem
            key={item.id}
            value={item.id}
            className={cn(compact && "py-1 pl-1.5 pr-6 text-xs")}
          >
            <span className="inline-flex items-center gap-1.5">
              <img
                src={FLAG_SRC[item.flag]}
                width={compact ? 14 : 20}
                height={compact ? 10 : 15}
                alt=""
                className="rounded-[2px]"
              />
              {item.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
