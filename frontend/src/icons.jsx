export default function Icon({ name, size = 22, ...props }) {
  const paths = {
    train: <><rect x="5" y="3" width="14" height="16" rx="4"/><path d="M5 12h14M8 22l2-3m6 0 2 3M9 7h6"/><path d="M9 15h.01M15 15h.01" strokeWidth="3"/></>,
    list: <><path d="m3 6 1.5 1.5L7 5M10 6h11M3 12l1.5 1.5L7 11M10 12h11M3 18l1.5 1.5L7 17M10 18h11"/></>,
    plus: <path d="M12 5v14M5 12h14"/>, arrow: <path d="M5 12h14m-6-6 6 6-6 6"/>, back: <path d="M19 12H5m6-6-6 6 6 6"/>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    check: <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
    tag: <><path d="M3 4h8l10 10-7 7L3 10Z"/><circle cx="7.5" cy="8" r="1"/></>,
    spark: <><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/></>,
    stand: <><circle cx="12" cy="4" r="2"/><path d="m8 21 3-8 3 8M11 13l1-6 4 5M12 7l-5 5"/></>,
    sit: <><circle cx="13" cy="4" r="2"/><path d="M12 8v6h5l2 7M6 9v9h8M6 21v-3"/></>,
    flag: <><path d="M5 22V3c5-4 9 4 14 0v11c-5 4-9-4-14 0"/></>,
    edit: <><path d="m15 4 5 5M4 20l5-1L21 7l-5-5L4 14Z"/></>,
    trash: <><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></>,
    pin: <><path d="m8 3 9 3-2 5 3 4-6-1-4 4-2-2 2-5-3-3ZM7 17l-4 4"/></>,
    settings: <><path d="M3 7h18M3 17h18"/><circle cx="9" cy="7" r="3" fill="currentColor"/><circle cx="15" cy="17" r="3" fill="currentColor"/></>,
    search: <><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></>,
    laptop: <><rect x="5" y="4" width="14" height="12" rx="1"/><path d="m5 16-3 4h20l-3-4"/></>,
    phone: <><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name] || paths.spark}</svg>;
}
