import { fieldConfig } from "@/content/fields";
import { cssVars } from "@/lib/css-vars";

/** Applies a field's accent colours (from content/fields.ts) to everything inside. */
export function FieldTheme({ slug, children }: { slug: string | null | undefined; children: React.ReactNode }) {
  const f = fieldConfig(slug);
  return <div style={cssVars({ "--accent": f.accent, "--tint": f.tint })}>{children}</div>;
}
