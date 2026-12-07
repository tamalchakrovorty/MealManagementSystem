"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { DatePickerField } from "@/components/ui/date-picker-field";
import { popup } from "@/lib/popup";

type SlotQty = { breakfast: string; lunch: string; dinner: string };

const MEAL_OFF_OPTIONS: Record<
  string,
  { label: string; color: string; bg: string; lockedQty: number | null }
> = {
  off: { label: "OFF", color: "#e5484d", bg: "#fadada", lockedQty: 0 },
  rice_only: { label: "Rice Only", color: "#d98a1c", bg: "#fff2df", lockedQty: 0.5 },
  curry_only: { label: "Curry Only", color: "#c47a20", bg: "#fef3e2", lockedQty: 0.5 },
  on: { label: "On", color: "#1fae70", bg: "#e3faf0", lockedQty: null },
};

export function MealsTab({ messId, members }: { messId: string; members: any[] }) {
  const router = useRouter();
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [mealType, setMealType] = useState<"regular" | "guest">("regular");
  const [slot, setSlot] = useState<"breakfast" | "lunch" | "dinner">("breakfast");
  const [breakfastMenu, setBreakfastMenu] = useState("");
  const [lunchMenu, setLunchMenu] = useState("");
  const [dinnerMenu, setDinnerMenu] = useState("");
  const [mealData, setMealData] = useState<Record<string, SlotQty>>(() => {
    const init: Record<string, SlotQty> = {};
    for (const m of members) {
      init[m.user_id] = { breakfast: "0", lunch: "0", dinner: "0" };
    }
    return init;
  });
  const [mealOffMap, setMealOffMap] = useState<
    Record<string, { breakfast: string; lunch: string; dinner: string }>
  >({});
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const fetchData = async () => {
      setFetching(true);
      try {
        const [mealRes, menuRes] = await Promise.all([
          fetch(
            `/api/admin/meals?mess_id=${messId}&date=${date}&is_guest=${mealType === "guest"}&meal_off_date=${date}`,
            { signal: controller.signal }
          ),
          fetch(`/api/admin/menu?mess_id=${messId}&date=${date}`, { signal: controller.signal }),
        ]);
        const mealData = await mealRes.json();
        const menuData = await menuRes.json();
        if (!cancelled) {
          const saved = mealData.meals || {};
          const offData = mealData.mealOffData || {};
          const updated: Record<string, SlotQty> = {};
          for (const m of members) {
            const off = offData[m.user_id];
            if (off) {
              const breakfastOpt = MEAL_OFF_OPTIONS[off.breakfast];
              const lunchOpt = MEAL_OFF_OPTIONS[off.lunch];
              const dinnerOpt = MEAL_OFF_OPTIONS[off.dinner];
              updated[m.user_id] = {
                breakfast: String(breakfastOpt?.lockedQty ?? 0),
                lunch: String(lunchOpt?.lockedQty ?? 0),
                dinner: String(dinnerOpt?.lockedQty ?? 0),
              };
            } else {
              const s = saved[m.user_id];
              if (s) {
                updated[m.user_id] = {
                  breakfast: s.breakfast > 0 ? String(s.breakfast) : "0",
                  lunch: s.lunch > 0 ? String(s.lunch) : "0",
                  dinner: s.dinner > 0 ? String(s.dinner) : "0",
                };
              } else {
                updated[m.user_id] = { breakfast: "0", lunch: "0", dinner: "0" };
              }
            }
          }
          setMealData(updated);
          setMealOffMap(offData);
          const menu = menuData.menu || {};
          setBreakfastMenu(menu.breakfast_menu || menu.breakfast || "");
          setLunchMenu(menu.lunch_menu || menu.lunch || "");
          setDinnerMenu(menu.dinner_menu || menu.dinner || "");
          setFetching(false);
        }
      } catch {
        if (!cancelled) setFetching(false);
      }
    };

    fetchData();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [date, messId, mealType]);

  const isSlotLocked = (userId: string, checkSlot: "breakfast" | "lunch" | "dinner") => {
    const off = mealOffMap[userId];
    if (!off) return false;
    const option = off[checkSlot];
    return option === "off" || option === "rice_only" || option === "curry_only";
  };

  const getSlotBadge = (userId: string, checkSlot: "breakfast" | "lunch" | "dinner") => {
    const off = mealOffMap[userId];
    if (!off) return null;
    const option = off[checkSlot];
    return MEAL_OFF_OPTIONS[option] || null;
  };

  const handleChange = (userId: string, val: string) => {
    if (isSlotLocked(userId, slot)) return;
    if (val === "" || val === ".") {
      setMealData((prev) => ({ ...prev, [userId]: { ...prev[userId], [slot]: val } }));
      return;
    }
    const num = Number(val);
    if (!isNaN(num) && num >= 0) {
      setMealData((prev) => ({ ...prev, [userId]: { ...prev[userId], [slot]: val } }));
    }
  };

  const handleBlur = (userId: string) => {
    if (isSlotLocked(userId, slot)) return;
    const val = mealData[userId]?.[slot] || "0";
    const num = Number(val);
    if (isNaN(num) || num < 0) {
      setMealData((prev) => ({ ...prev, [userId]: { ...prev[userId], [slot]: "0" } }));
    }
  };

  const increment = (userId: string) => {
    if (isSlotLocked(userId, slot)) return;
    setMealData((prev) => {
      const cur = Number(prev[userId]?.[slot] || 0);
      return { ...prev, [userId]: { ...prev[userId], [slot]: String(cur + 0.25) } };
    });
  };

  const decrement = (userId: string) => {
    if (isSlotLocked(userId, slot)) return;
    setMealData((prev) => {
      const cur = Number(prev[userId]?.[slot] || 0);
      const next = Math.max(0, cur - 0.25);
      return { ...prev, [userId]: { ...prev[userId], [slot]: String(next) } };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const isGuest = mealType === "guest";
    const entries: any[] = [];
    for (const [userId, data] of Object.entries(mealData)) {
      const breakfastVal = Number(data.breakfast);
      const lunchVal = Number(data.lunch);
      const dinnerVal = Number(data.dinner);
      if (!isNaN(breakfastVal) && breakfastVal > 0) {
        entries.push({
          mess_id: messId,
          user_id: userId,
          date,
          slot: "breakfast",
          quantity: breakfastVal,
          is_guest: isGuest,
        });
      }
      if (!isNaN(lunchVal) && lunchVal > 0) {
        entries.push({
          mess_id: messId,
          user_id: userId,
          date,
          slot: "lunch",
          quantity: lunchVal,
          is_guest: isGuest,
        });
      }
      if (!isNaN(dinnerVal) && dinnerVal > 0) {
        entries.push({
          mess_id: messId,
          user_id: userId,
          date,
          slot: "dinner",
          quantity: dinnerVal,
          is_guest: isGuest,
        });
      }
    }
    if (entries.length === 0) {
      popup.error("No meals entered");
      setLoading(false);
      return;
    }
    const [res] = await Promise.all([
      fetch("/api/admin/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      }),
      fetch("/api/admin/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mess_id: messId,
          date,
          breakfast_menu: breakfastMenu,
          lunch_menu: lunchMenu,
          dinner_menu: dinnerMenu,
        }),
      }),
    ]);
    if (!res.ok) {
      const d = await res.json();
      popup.error(d.error);
    } else {
      popup.success(`${entries.length} meal entries saved`);
      router.refresh();
    }
    setLoading(false);
  };

  const isGuest = mealType === "guest";
  const activeColor = isGuest
    ? "#7c6cf6"
    : slot === "breakfast"
      ? "#6a4fd8"
      : slot === "lunch"
        ? "#1bbf7e"
        : "#d98a1c";
  const activeBg = isGuest
    ? "#ece9fe"
    : slot === "breakfast"
      ? "#f3f0fe"
      : slot === "lunch"
        ? "#e3faf0"
        : "#fff2df";

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 md:space-y-0 md:grid md:grid-cols-[1fr_1.5fr] md:gap-5"
    >
      {/* Card 1: Date & Menu */}
      <div className="bg-card rounded-[18px] p-4 md:p-5 shadow-[0_2px_8px_rgba(0,0,0,0.06)] border border-border transition-all duration-300 md:hover:-translate-y-[2px] md:hover:shadow-[0_4px_16px_rgba(0,0,0,0.1)]">
        <h3 className="text-[15px] md:text-[17px] font-bold mb-4">Date & Menu</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Date</label>
            <DatePickerField value={date} onChange={setDate} className="w-full" />
          </div>

          {/* Breakfast / Lunch / Dinner Toggle */}
          <div className="bg-muted rounded-[14px] p-1.5 flex">
            <button
              type="button"
              onClick={() => setSlot("breakfast")}
              className={`flex-1 py-2.5 md:py-3 rounded-[10px] text-[13px] md:text-[14px] font-bold transition-all ${
                slot === "breakfast" ? "bg-breakfast text-white shadow-sm" : "text-muted-foreground"
              }`}
            >
              Breakfast
            </button>
            <button
              type="button"
              onClick={() => setSlot("lunch")}
              className={`flex-1 py-2.5 md:py-3 rounded-[10px] text-[13px] md:text-[14px] font-bold transition-all ${
                slot === "lunch" ? "bg-lunch text-white shadow-sm" : "text-muted-foreground"
              }`}
            >
              Lunch
            </button>
            <button
              type="button"
              onClick={() => setSlot("dinner")}
              className={`flex-1 py-2.5 md:py-3 rounded-[10px] text-[13px] md:text-[14px] font-bold transition-all ${
                slot === "dinner" ? "bg-dinner text-white shadow-sm" : "text-muted-foreground"
              }`}
            >
              Dinner
            </button>
          </div>

          {/* Menu Input — shows only active slot */}
          {slot === "breakfast" ? (
            <div>
              <label className="block text-xs font-semibold text-breakfast mb-1.5">
                Breakfast Menu
              </label>
              <textarea
                placeholder="e.g. Poha, Egg, Bread"
                value={breakfastMenu}
                onChange={(e) => setBreakfastMenu(e.target.value)}
                rows={3}
                className="w-full border border-breakfast-border rounded-xl px-3 py-2.5 md:py-3 text-sm outline-none focus:border-breakfast transition-colors bg-breakfast-bg resize-none"
              />
            </div>
          ) : slot === "lunch" ? (
            <div>
              <label className="block text-xs font-semibold text-lunch mb-1.5">Lunch Menu</label>
              <textarea
                placeholder="e.g. Egg, Rice, Dal"
                value={lunchMenu}
                onChange={(e) => setLunchMenu(e.target.value)}
                rows={3}
                className="w-full border border-lunch-border rounded-xl px-3 py-2.5 md:py-3 text-sm outline-none focus:border-lunch transition-colors bg-lunch-bg resize-none"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-dinner mb-1.5">Dinner Menu</label>
              <textarea
                placeholder="e.g. Chicken, Bread, Salad"
                value={dinnerMenu}
                onChange={(e) => setDinnerMenu(e.target.value)}
                rows={3}
                className="w-full border border-dinner-border rounded-xl px-3 py-2.5 md:py-3 text-sm outline-none focus:border-dinner transition-colors bg-dinner-bg resize-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* Card 2: Meals Input */}
      <div className="bg-card rounded-[18px] p-4 md:p-5 shadow-[0_2px_8px_rgba(0,0,0,0.06)] border border-border transition-all duration-300 md:hover:-translate-y-[2px] md:hover:shadow-[0_4px_16px_rgba(0,0,0,0.1)]">
        <h3 className="text-[15px] md:text-[17px] font-bold mb-4">Input Meals</h3>
        <div className="space-y-4">
          {/* Regular / Guest Toggle */}
          <div className="bg-muted rounded-[14px] p-1.5 flex">
            <button
              type="button"
              onClick={() => setMealType("regular")}
              className={`flex-1 py-2.5 md:py-3 rounded-[10px] text-[13px] md:text-[14px] font-bold transition-all ${
                mealType === "regular"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground"
              }`}
            >
              Regular
            </button>
            <button
              type="button"
              onClick={() => setMealType("guest")}
              className={`flex-1 py-2.5 md:py-3 rounded-[10px] text-[13px] md:text-[14px] font-bold transition-all ${
                mealType === "guest"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground"
              }`}
            >
              Guest
            </button>
          </div>

          {/* Column Header */}
          <div className="grid grid-cols-[1fr_120px] md:grid-cols-[1fr_160px] items-center text-[11px] md:text-[12px] font-bold tracking-wider text-muted-foreground pb-2 border-b border-border">
            <span>{isGuest ? "BROUGHT BY" : "MEMBER"}</span>
            <span
              className="text-center rounded-lg py-1"
              style={{ color: activeColor, background: activeBg }}
            >
              {isGuest ? "GUEST " : ""}
              {slot.toUpperCase()}
            </span>
          </div>

          {/* Member Rows */}
          <div className="space-y-1 max-h-[28rem] md:max-h-[32rem] overflow-y-auto">
            {fetching ? (
              <div className="flex items-center justify-center py-8">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                <span className="text-sm text-muted-foreground ml-2">Loading meals...</span>
              </div>
            ) : (
              members.map((member: any) => {
                const data = mealData[member.user_id] || {
                  breakfast: "0",
                  lunch: "0",
                  dinner: "0",
                };
                const val = data[slot];
                const locked = isSlotLocked(member.user_id, slot);
                const badge = getSlotBadge(member.user_id, slot);
                return (
                  <div
                    key={member.user_id}
                    className="grid grid-cols-[1fr_120px] md:grid-cols-[1fr_160px] items-center py-2.5 md:py-3 border-b border-border last:border-0 md:hover:bg-muted md:transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0 pr-2">
                      {member.avatar_url ? (
                        <img
                          src={member.avatar_url}
                          alt=""
                          className="w-[28px] h-[28px] md:w-[32px] md:h-[32px] rounded-full object-cover shrink-0 bg-muted"
                        />
                      ) : (
                        <div
                          className="w-[28px] h-[28px] md:w-[32px] md:h-[32px] rounded-full flex items-center justify-center font-bold text-[11px] shrink-0"
                          style={{ background: activeBg, color: activeColor }}
                        >
                          {(member.name || "?").charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span className="text-[13px] md:text-[14px] font-medium text-foreground truncate">
                        {member.name || "Unknown"}
                      </span>
                    </div>
                    <div className="flex items-center justify-center gap-1">
                      {locked && badge ? (
                        <span
                          className="text-[10px] md:text-[11px] font-bold px-2 py-1 rounded-lg"
                          style={{ color: badge.color, background: badge.bg }}
                        >
                          {badge.label}
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => decrement(member.user_id)}
                            className="w-8 h-8 md:w-9 md:h-9 rounded-lg flex items-center justify-center text-sm md:text-[15px] font-bold leading-none shrink-0 transition-colors hover:opacity-80"
                            style={{ background: activeBg, color: activeColor }}
                          >
                            −
                          </button>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={val}
                            onChange={(e) => handleChange(member.user_id, e.target.value)}
                            onBlur={() => handleBlur(member.user_id)}
                            className="w-12 text-center text-sm md:text-[15px] font-bold text-foreground border-b border-input outline-none transition-colors bg-transparent"
                            style={{ borderColor: `${activeColor}33` }}
                          />
                          <button
                            type="button"
                            onClick={() => increment(member.user_id)}
                            className="w-8 h-8 md:w-9 md:h-9 rounded-lg text-white flex items-center justify-center text-sm md:text-[15px] font-bold leading-none shrink-0 transition-colors hover:opacity-80"
                            style={{ background: activeColor }}
                          >
                            +
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-primary-foreground rounded-xl py-3 md:py-3.5 text-sm md:text-[15px] font-bold disabled:opacity-60 transition-colors hover:bg-primary/90"
          >
            {loading ? "Saving..." : isGuest ? "Save Guest Meals" : "Save Meals"}
          </button>
        </div>
      </div>
    </form>
  );
}
