/** Hero: the device image, centred. */
export function DeviceHero({ image }: { image: string }) {
  return (
    <div className="dev-hero" aria-hidden>
      <img className="dev-hero__img" src={image} alt="" />
    </div>
  )
}
