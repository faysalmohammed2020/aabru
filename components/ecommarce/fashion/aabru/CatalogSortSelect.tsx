"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function CatalogSortSelect({ value, options }: { value: string; options: Array<{ value: string; label: string; href: string }> }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <label className="aabru-sort" data-pending={pending}>
    <span>Sort by</span>
    <select value={value} aria-label="Sort products" onChange={event => {
      const option = options.find(item => item.value === event.target.value);
      if (option) startTransition(() => router.push(option.href, { scroll: false }));
    }}>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </label>;
}
