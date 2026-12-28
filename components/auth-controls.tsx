import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs"
import { Suspense } from "react"

import { Button } from "@/components/ui/button"

export function AuthControls() {
  return (
    <div className="flex h-9 items-center gap-2">
      <Suspense>
        <Show when="signed-out">
          <SignInButton>
            <Button variant="outline">Sign in</Button>
          </SignInButton>
          <SignUpButton>
            <Button>Sign up</Button>
          </SignUpButton>
        </Show>
        <Show when="signed-in">
          <UserButton />
        </Show>
      </Suspense>
    </div>
  )
}
