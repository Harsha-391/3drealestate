import type { ProjectInput } from "@/lib/schema";

/**
 * The only file to edit for a new project (plus its folder in public/projects/<slug>/).
 * Asset paths are relative to that folder. Angles are degrees. Polygon points are hero-image pixels.
 * Everything below is SAMPLE content. Images are AI-generated (Gemini) stand-ins: replace before launch.
 */
const project: ProjectInput = {
  project: {
    slug: "sample-residences",
    name: "Sample Residences",
    city: "Sample City",
    description: "SAMPLE: AI-generated imagery that demonstrates the facade, floor and 360° tour flow.",
    heroImage: { src: "hero.jpg", width: 2752, height: 1536 },
    whatsappNumber: "+910000000000", // SAMPLE
    disclaimer:
      "SAMPLE disclaimer. Images are AI-generated illustrations. Areas, configurations and availability are indicative and do not form an offer.",
    reraNumber: "SAMPLE-RERA-000000",
  },

  // Polygons trace each floor's band: front face, then the side face receding to the right.
  floors: [
    floor(1, "Sample Residence A", "available", [920, 975], [1095, 1112]),
    floor(2, "Sample Residence B", "available", [746, 838], [920, 975]),
    floor(3, "Sample Residence C", "limited", [572, 698], [746, 838]),
    floor(4, "Sample Residence D", "sold", [398, 560], [572, 698]),
    {
      ...floor(5, "Sample Penthouse", "limited", [222, 420], [398, 560]),
      description: "SAMPLE: the top-floor residence, set back behind a private terrace.",
      configuration: "SAMPLE · 4 BHK",
      carpetArea: "SAMPLE · 2,100 sq ft",
      polygon: [[450, 222], [2110, 222], [2375, 420], [2375, 560], [2110, 398], [450, 398]],
    },
  ],

  rooms: [1, 2, 3, 4, 5].flatMap((n) => [
    room(n, "living", "Living room", { x: 45, y: 55 }),
    room(n, "kitchen", "Kitchen & dining", { x: 78, y: 28 }),
    room(n, "bedroom", "Bedroom", { x: 15, y: 28 }),
    n === 5 ? room(n, "terrace", "Terrace", { x: 45, y: 90 }) : room(n, "balcony", "Balcony", { x: 45, y: 90 }),
  ]),

  // Hotspot yaws are where each doorway sits in the sample images.
  links: [1, 2, 3, 4, 5].flatMap((n) => {
    const outside = n === 5 ? "terrace" : "balcony";
    return [
      link(n, "living", "kitchen", -45, -8),
      link(n, "living", outside, -5, -4),
      link(n, "living", "bedroom", 72, -4),
      link(n, "kitchen", "living", 10, -4),
      link(n, "bedroom", "living", -70, -4),
      link(n, outside, "living", n === 5 ? -40 : -22, -4),
    ];
  }),
};

export default project;

// Helpers keep the sample short. A real project can list floors, rooms and links literally.
type Status = "available" | "limited" | "sold";

function floor(n: number, name: string, status: Status, top: [number, number], bottom: [number, number]) {
  return {
    id: `level-0${n}`,
    number: n,
    name,
    description: "SAMPLE: a three-bedroom residence with an open living room, kitchen and balcony.",
    configuration: "SAMPLE · 3 BHK",
    carpetArea: "SAMPLE · 1,250 sq ft",
    status,
    // [front-face y, far side-face y] for the floor's upper and lower edges
    polygon: [[340, top[0]], [2110, top[0]], [2375, top[1]], [2375, bottom[1]], [2110, bottom[0]], [340, bottom[0]]] as [number, number][],
    plan: `plan-level-0${n}.svg`,
    // The penthouse has no clip on purpose, so the simple-fade path is always exercised.
    transitionVideo: n < 5 ? `transition-level-0${n}.mp4` : undefined,
    startRoomId: `l${n}-living`,
  };
}

function room(n: number, kind: string, name: string, planPosition: { x: number; y: number }) {
  return {
    id: `l${n}-${kind}`,
    floorId: `level-0${n}`,
    name,
    // Floors share the same sample images.
    panorama: `pano/${kind}.jpg`,
    preview: `pano/${kind}-preview.webp`,
    initialView: { yaw: 0, pitch: 0, zoom: 10 },
    planPosition,
    coverage: 180, // Gemini images are ~180° wide-angle, not full 360° panoramas
  };
}

function link(n: number, from: string, to: string, yaw: number, pitch: number) {
  return { from: `l${n}-${from}`, to: `l${n}-${to}`, hotspot: { yaw, pitch }, arrivalView: { yaw: 0, pitch: 0 } };
}
