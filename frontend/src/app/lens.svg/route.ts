// Project a twisted annulus into the picture plane. Each contour is a closed
// loop so that the optical engraving stays sharp at every display size.
const loops = Array.from({ length: 90 }, (_, i) => {
  const band = i / 89;
  return (
    Array.from({ length: 121 }, (_, j) => {
      const angle = (j * Math.PI) / 60;
      const twist = angle + 0.7;
      const radius = 111 + band * 70 + 25 * Math.cos(2 * angle + band * 2.2);
      const x = radius * Math.cos(angle);
      const y = radius * Math.sin(angle);
      const z =
        49 * Math.sin(2 * twist + band * 2.9) + 19 * Math.sin(angle - band * 3);
      const px = x * 0.91 - y * 0.38;
      const py = x * 0.19 + y * 0.59 - z * 0.94;
      return (
        (j ? "L" : "M") + (245 + px).toFixed(1) + " " + (182 + py).toFixed(1)
      );
    }).join(" ") + "Z"
  );
});

export const dynamic = "force-static";
export function GET() {
  const paths = loops
    .map(
      (d, i) =>
        `<path d="${d}" stroke="${i % 7 === 0 ? "#d4ef95" : "#83b985"}" stroke-width="${i % 7 === 0 ? 1.05 : 0.78}" opacity="${(0.68 + i / 330).toFixed(3)}"/>`,
    )
    .join("");
  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 490 364" fill="none">${paths}</svg>`,
    {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=86400",
      },
    },
  );
}
