import { useI18n } from '../../i18n/I18nContext';
import type { Locale } from '../../i18n/types';

interface LanguageSwitcherProps {
  compact?: boolean;
}

const OPTIONS: Array<{ code: Locale; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'tr', label: 'TR' },
];

export function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t.common.languageSwitchAria}
      className="inline-flex items-center rounded-lg border border-[#2c3440] bg-[#14181c] p-0.5 shrink-0"
    >
      {OPTIONS.map((opt) => {
        const active = locale === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            aria-pressed={active}
            onClick={() => setLocale(opt.code)}
            className={`rounded-md font-semibold transition-colors ${
              compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
            } ${
              active
                ? 'bg-[#283038] text-[#00e054]'
                : 'text-[#99aabb] hover:text-[#eef2f6]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
