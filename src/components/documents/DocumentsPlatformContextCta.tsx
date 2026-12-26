import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Minimaler Kontext-Hinweis zur globalen Dokumentenplattform (Phase 2).
 * Keine neue Navigationsebene — nur Abschnitt + ein Link.
 */
export function DocumentsPlatformContextCta({
  href,
  title,
  body,
  linkLabel,
}: {
  href: string;
  title: string;
  body: string;
  linkLabel: string;
}) {
  return (
    <Card size="sm">
      <CardHeader className="border-b pb-3">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{body}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" size="sm" nativeButton={false} render={<Link href={href} />}>
          {linkLabel}
        </Button>
      </CardContent>
    </Card>
  );
}
