import { useMemo } from 'react';
import { Utensils } from 'lucide-react';
import {
  DAY_LABELS_TR,
  getIsoDateString,
  getTurkishDayOfWeek,
  type DormMenuDay,
  type ThemePalette,
  type WidgetConfig,
} from '@silvia/shared';

interface Props {
  menus: DormMenuDay[];
  widget: WidgetConfig;
  now: Date;
  palette: ThemePalette;
  accent: string;
}

export function DormMenuWidget({ menus, widget, now, palette, accent }: Props) {
  const showCalories = widget.settings?.showCalories ?? true;
  const todayIso = getIsoDateString(now);
  const todayDay = getTurkishDayOfWeek(now);

  const menu = useMemo(() => {
    return (
      menus.find((m) => m.date === todayIso) ??
      menus.find((m) => m.dayOfWeek === todayDay) ??
      menus[0]
    );
  }, [menus, todayIso, todayDay]);

  if (!menu) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center" style={{ color: palette.textMuted }}>
        <Utensils className="h-7 w-7 opacity-40" />
        <p className="text-sm font-medium">Yemek listesi henüz eklenmemiş.</p>
      </div>
    );
  }

  const meals = [
    { label: 'Öğle Yemeği', items: menu.lunch, cal: menu.lunchCalories },
  ];

  return (
    <div className="flex h-full flex-col gap-2 overflow-hidden">
      <div className="flex items-center justify-between text-xs" style={{ color: palette.textMuted }}>
        <span className="font-semibold uppercase tracking-wider" style={{ color: accent }}>
          {menu.dayOfWeek ? DAY_LABELS_TR[menu.dayOfWeek] : 'Günün'} Menüsü
        </span>
        {showCalories && menu.lunchCalories != null && (
          <span className="tabular-nums text-[11px]">
            Toplam: {menu.lunchCalories ?? 0} kcal
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 overflow-hidden">
        {meals.map((meal) => (
          <div
            key={meal.label}
            className="flex flex-1 flex-col justify-center rounded-lg border px-3 py-1.5"
            style={{ backgroundColor: palette.surfaceElevated, borderColor: palette.border }}
          >
            <div className="flex items-center justify-between gap-2 mb-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: accent }}>
                {meal.label}
              </span>
              {showCalories && meal.cal ? (
                <span className="tabular-nums text-[10px] font-medium" style={{ color: palette.textMuted }}>
                  {meal.cal} kcal
                </span>
              ) : null}
            </div>
            <p
              className="break-words leading-snug"
              style={{ color: palette.textPrimary, fontSize: 'calc(0.79rem * var(--font-scale))' }}
            >
              {meal.items.length > 0 ? meal.items.join(' · ') : 'Menü girilmedi'}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
