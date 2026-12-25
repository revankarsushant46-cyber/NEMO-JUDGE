"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "./ui";

export type SelectOption<T extends string = string> = {
  value: T;
  label: string;
};

/**
 * Custom obsidian-glass dropdown matching the NEMO-JUDGE theme:
 * - Rounded popover rendered via portal so parent overflow never clips it.
 * - Each option carries a subtle grey/graphite gradient matching Bento cards.
 * - Light green tint on hover; crisp green accent + check mark when selected.
 * - Full keyboard navigation (ArrowUp/Down, Enter, Space, Escape).
 */
export function Select<T extends string = string>({
  value,
  onChange,
  options,
  id,
  "aria-label": ariaLabel,
  className,
  size = "md",
  placeholder = "Select…",
}: {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  id?: string;
  "aria-label"?: string;
  className?: string;
  size?: "sm" | "md";
  placeholder?: string;
}) {
  const autoId = useId();
  const listboxId = `${id || autoId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; flip: boolean } | null>(null);

  const selected = options.find((o) => o.value === value);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estHeight = Math.min(300, options.length * 42 + 16);
    const spaceBelow = window.innerHeight - rect.bottom;
    const flip = spaceBelow < estHeight && rect.top > estHeight;
    setPos({
      top: flip ? rect.top - 6 : rect.bottom + 6,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 190) - 8)),
      width: Math.max(rect.width, 190),
      flip,
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const cur = options.findIndex((o) => o.value === value);
    setActiveIdx(cur >= 0 ? cur : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => (options.length ? (i + 1) % options.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) => (options.length ? (i - 1 + options.length) % options.length : 0));
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const opt = options[activeIdx];
        if (opt) {
          onChange(opt.value);
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    };
    const onViewportChange = () => updatePosition();
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeIdx, options]);

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "group inline-flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-gradient-to-b from-elevated/90 to-page/90 px-3 text-left text-ink shadow-[0_1px_0_rgba(255,255,255,0.04)_inset] backdrop-blur-md transition-all duration-150",
          "hover:border-accent/40 hover:from-accent/[0.08] hover:to-page/90",
          "focus-visible:border-accent/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25",
          open && "border-accent/60 shadow-[0_0_0_2px_rgba(194,240,74,0.14)]",
          size === "sm" ? "h-8 text-[13px]" : "h-9 text-[13.5px]",
          className
        )}
      >
        <span className={cn("truncate", !selected && "text-faint")}>{selected ? selected.label : placeholder}</span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-faint transition-transform duration-200 group-hover:text-accent",
            open && "rotate-180 text-accent"
          )}
          aria-hidden
        />
      </button>

      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: pos.width,
              transform: pos.flip ? "translateY(-100%)" : undefined,
            }}
            className="z-[90] max-h-[300px] animate-scaleIn overflow-y-auto rounded-xl border border-line-strong/90 bg-[#0D110D]/95 p-1.5 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.88),0_0_0_1px_rgba(194,240,74,0.08)] backdrop-blur-xl"
          >
            <div className="flex flex-col gap-1">
              {options.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isFocused = idx === activeIdx;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-left text-[13px] transition-all duration-150",
                      isSelected
                        ? "border-accent/50 bg-gradient-to-r from-[#243612] via-[#1C2A0E] to-[#1A260D] font-medium text-accent shadow-[0_0_14px_-6px_rgba(194,240,74,0.45)]"
                        : isFocused
                          ? "border-accent/30 bg-gradient-to-r from-accent/[0.15] via-accent/[0.08] to-white/[0.03] text-ink"
                          : "border-white/[0.04] bg-gradient-to-br from-white/[0.045] to-white/[0.012] text-ink/90 hover:border-accent/30 hover:from-accent/[0.15] hover:via-accent/[0.08] hover:to-white/[0.03]"
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
