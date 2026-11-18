"use client";

import { Check, ChevronDown, Search, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button as AriaButton, Dialog, DialogTrigger, Popover } from "react-aria-components";

import { Button } from "@/components/tailgrids/core/button";
import { Input } from "@/components/tailgrids/core/input";
import { cn } from "@/utils/cn";

/** The searchable building/floor select from Figma 01.4, composed locally to keep this page isolated. */
export function ParkingSelect({ label, options, value, onChange, icon: Icon, leading, className }: {
  label: string;
  options: readonly { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  icon?: LucideIcon;
  leading?: ReactNode;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const current = options.find((option) => option.id === value);
  const matches = options.filter((option) => option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return (
    <DialogTrigger onOpenChange={() => setQuery("")}>
      <AriaButton aria-label={`${label}: ${current?.label ?? ""}`} className={cn("flex h-9 items-center gap-2 rounded-md border border-line bg-surface pr-2.5 pl-3 text-control text-fg outline-none aria-expanded:border-focus data-focus-visible:ring-2 data-focus-visible:ring-focus", className)}>
        {leading ?? (Icon && <Icon size={16} className={cn("shrink-0 text-fg-2")} aria-hidden />)}
        <span className={cn("min-w-0 flex-1 truncate text-left")}>{current?.label ?? label}</span>
        <ChevronDown size={16} className={cn("shrink-0 text-fg-3")} aria-hidden />
      </AriaButton>
      <Popover placement="bottom start" className={cn("z-40 min-w-56 rounded-pop border border-line bg-surface p-2 shadow-pop")}>
        <Dialog aria-label={label} className={cn("flex flex-col gap-2 outline-none")}>
          {({ close }) => <>
            <Input autoFocus aria-label={`ค้นหา${label}`} placeholder={`ค้นหา${label}`} icon={Search} value={query} onChange={(event) => setQuery(event.target.value)} />
            <div className={cn("flex max-h-64 flex-col gap-0.5 overflow-y-auto")}>
              {matches.map((option) => <Button key={option.id} variant="ghost" size="sm" aria-pressed={option.id === value} onClick={() => { onChange(option.id); close(); }} className={cn("justify-start", option.id === value && "bg-primary-soft font-semibold text-primary")}>
                <span className={cn("flex-1 text-left")}>{option.label}</span>
                {option.id === value && <Check size={16} aria-hidden />}
              </Button>)}
              {matches.length === 0 && <p className={cn("px-3 py-2 text-body text-fg-3")}>ไม่พบผลลัพธ์</p>}
            </div>
          </>}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
