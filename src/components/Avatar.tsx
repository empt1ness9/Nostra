import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Built-in avatars: value stored in profiles.avatar as "preset:<id>". */
export const PRESETS = [
  { id: "fox", emoji: "🦊", cls: "bg-chart-3" },
  { id: "panda", emoji: "🐼", cls: "bg-chart-1" },
  { id: "rocket", emoji: "🚀", cls: "bg-chart-4" },
  { id: "owl", emoji: "🦉", cls: "bg-chart-2" },
  { id: "moon", emoji: "🌙", cls: "bg-chart-5" },
] as const;

export function useAvatarUrl(path: string | undefined) {
  return useQuery({
    queryKey: ["avatar", path],
    enabled: !!path,
    staleTime: 30 * 60 * 1000,
    queryFn: async () => (await supabase.storage.from("avatars").createSignedUrl(path!, 3600)).data?.signedUrl ?? "",
  });
}

export function Avatar({ value, name, size = 32 }: { value: string; name: string; size?: number }) {
  const preset = value.startsWith("preset:") ? PRESETS.find((p) => `preset:${p.id}` === value) : undefined;
  const filePath = value && !preset ? value : undefined;
  const { data: url } = useAvatarUrl(filePath);
  const style = { width: size, height: size, fontSize: size * 0.55 };
  if (preset) return <span style={style} className={`grid shrink-0 place-items-center rounded-full ${preset.cls}`}>{preset.emoji}</span>;
  if (url) return <img src={url} alt="" style={style} className="shrink-0 rounded-full object-cover" />;
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return <span style={{ ...style, fontSize: size * 0.38 }} className="grid shrink-0 place-items-center rounded-full bg-accent font-semibold text-accent-foreground">{initials}</span>;
}
