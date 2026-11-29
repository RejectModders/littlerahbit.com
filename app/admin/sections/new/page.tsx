import { createSection } from "@/app/_actions/sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireAdmin } from "@/lib/session";
import Link from "next/link";

export default async function NewSectionPage() {
  await requireAdmin();
  return (
    <div className="mx-auto w-full max-w-2xl space-y-10 pt-2">
      <div>
        <Link
          href="/admin/sections"
          className="text-muted-foreground hover:text-foreground text-xs"
        >
          ← pages
        </Link>
        <h1 className="font-heading mt-2 text-4xl font-semibold tracking-tight">
          a new page
        </h1>
        <p className="text-foreground/65 mt-1 text-sm">
          what corner of your site would you like to add?
        </p>
      </div>

      <form action={createSection} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="title">title</Label>
          <Input
            id="title"
            name="title"
            required
            placeholder="e.g. Hobbies"
            className="font-heading text-lg"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="slug">slug</Label>
          <Input
            id="slug"
            name="slug"
            required
            placeholder="e.g. hobbies"
            pattern="[a-z0-9-]+"
          />
          <p className="text-muted-foreground text-xs">
            becomes the page url — /your-slug
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="kind">kind</Label>
          <select
            id="kind"
            name="kind"
            defaultValue="custom"
            className="border-input bg-input/30 rounded-md border px-3 py-2 text-sm"
          >
            <option value="custom">custom</option>
            <option value="about">about me</option>
            <option value="relationship">us</option>
            <option value="poems">poems</option>
            <option value="interests">interests</option>
            <option value="pets">pets</option>
            <option value="gallery">gallery</option>
          </select>
        </div>
        <Button
          type="submit"
          className="bg-gradient-brand text-primary-foreground border-0"
        >
          create page
        </Button>
      </form>
    </div>
  );
}
