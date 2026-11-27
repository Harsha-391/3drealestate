import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Experience from "@/components/experience/Experience";
import { config, heroUrl } from "@/lib/project";
import { parseRoute } from "@/lib/routes";

// One page serves "/" and "/floor/[floorId]/[roomId]", so moving between them with
// history.pushState never swaps the page tree and the experience keeps one instance.
export function generateStaticParams() {
  return [{ path: [] }, ...config.rooms.map((r) => ({ path: ["floor", r.floorId, r.id] }))];
}

export async function generateMetadata({ params }: PageProps<"/[[...path]]">): Promise<Metadata> {
  const route = parseRoute(config, (await params).path);
  if (!route) return {};
  const floor = config.floors.find((f) => f.id === route.floorId)!;
  const room = config.rooms.find((r) => r.id === route.roomId)!;
  return { title: `${room.name}, Level ${String(floor.number).padStart(2, "0")}`, description: floor.description };
}

export default async function Page({ params }: PageProps<"/[[...path]]">) {
  const route = parseRoute(config, (await params).path);
  if (route === undefined) notFound();
  return <Experience config={config} heroUrl={heroUrl} initialRoute={route} />;
}
