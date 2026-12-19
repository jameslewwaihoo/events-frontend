import terrace from "../assets/wish-garden/rose-terrace.webp";

export default function WishGardenScenery() {
  return (
    <div className="wish-garden__scenery" aria-hidden="true">
      <img src={terrace} alt="" draggable="false" fetchPriority="high" />
      {Array.from({ length: 6 }, (_, i) => (
        <i key={i} style={{
          left: ((i * 37) % 102 - 5) + "%",
          animationDelay: -(i * 4.71) + "s",
          animationDuration: (11 + (i * 7) % 10) + "s",
        }} />
      ))}
    </div>
  );
}
