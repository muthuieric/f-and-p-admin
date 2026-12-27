import { SearchX } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/common/states";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState icon={SearchX} title="Page not found" action={<Button asChild><Link href="/">Go to the home page</Link></Button>}>
      The link may be old or mistyped.
    </EmptyState>
  );
}
