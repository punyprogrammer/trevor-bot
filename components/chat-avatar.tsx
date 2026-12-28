import { Avatar, Style } from "@dicebear/core"
import gaze3d from "@dicebear/styles/gaze-3d.json" with { type: "json" }
import Image from "next/image"
import { useMemo } from "react"

const style = new Style(gaze3d)

type ChatAvatarProps = {
  seed: string
  animated?: boolean
  className?: string
}

export function ChatAvatar({
  seed,
  animated = false,
  className,
}: ChatAvatarProps) {
  const src = useMemo(
    () => new Avatar(style, { seed, animation: animated }).toDataUri(),
    [seed, animated]
  )

  return (
    <Image
      src={src}
      alt=""
      width={32}
      height={32}
      unoptimized
      className={className}
    />
  )
}
