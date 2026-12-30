"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { ShuffleIcon } from "lucide-react"
import { nanoid } from "nanoid"
import { useRouter } from "next/navigation"
import { useEffect, useId, useState, type ReactElement } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"

import { createBot, deleteBot, updateBot } from "@/actions/bot"
import { ChatAvatar } from "@/components/chat-avatar"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { createBotSchema, type CreateBotInput } from "@/db/schema"

const presets = [
  {
    name: "Ada",
    job: "Research assistant",
    instructions:
      "Answer briefly, cite sources, and ask before running anything destructive.",
  },
  {
    name: "Linus",
    job: "Code reviewer",
    instructions:
      "Look for bugs and security issues first, then suggest small, concrete fixes.",
  },
  {
    name: "Jane",
    job: "Writing editor",
    instructions:
      "Tighten the wording and fix grammar while keeping the author's voice.",
  },
  {
    name: "Socrates",
    job: "Tutor",
    instructions:
      "Explain one step at a time and check understanding with short questions.",
  },
]

type EditableBot = {
  id: string
  name: string
  job: string
  avatar: string
  instructions: string | null
}

function defaultValues(): CreateBotInput {
  return { name: "", job: "", instructions: "", avatar: nanoid() }
}

function botValues(bot: EditableBot): CreateBotInput {
  return {
    name: bot.name,
    job: bot.job,
    avatar: bot.avatar,
    instructions: bot.instructions ?? "",
  }
}

export function BotDialog({
  trigger,
  bot,
  open: openProp,
  onOpenChange,
}: {
  trigger?: ReactElement
  bot?: EditableBot
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const formId = useId()
  const router = useRouter()
  const [internalOpen, setInternalOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const open = openProp ?? internalOpen
  const setOpen = onOpenChange ?? setInternalOpen
  const editing = bot !== undefined
  const form = useForm<CreateBotInput>({
    resolver: zodResolver(createBotSchema),
    defaultValues: bot ? botValues(bot) : defaultValues(),
  })
  const [avatar, job] = useWatch({
    control: form.control,
    name: ["avatar", "job"],
  })
  const { isSubmitting } = form.formState
  const botId = bot?.id
  const botName = bot?.name
  const botJob = bot?.job
  const botAvatar = bot?.avatar
  const botInstructions = bot?.instructions

  useEffect(() => {
    if (!open) return
    form.reset(
      botId
        ? {
            name: botName ?? "",
            job: botJob ?? "",
            avatar: botAvatar ?? "",
            instructions: botInstructions ?? "",
          }
        : defaultValues()
    )
  }, [open, botId, botName, botJob, botAvatar, botInstructions, form])

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)
    if (!nextOpen) setConfirmOpen(false)
  }

  function applyPreset([selected]: string[]) {
    const preset = presets.find((item) => item.job === selected)
    if (!preset) return
    form.reset({ ...preset, avatar })
  }

  async function onDelete() {
    if (!bot) return
    setIsDeleting(true)
    try {
      const result = await deleteBot(bot.id)
      if (result.error !== undefined) {
        toast.add({
          type: "error",
          title: "Couldn't delete bot",
          description: result.error,
        })
        return
      }
      toast.add({ type: "success", title: `${bot.name} deleted` })
      setConfirmOpen(false)
      setOpen(false)
      router.replace("/")
    } catch {
      toast.add({
        type: "error",
        title: "Couldn't delete bot",
        description: "Something went wrong. Please try again.",
      })
    } finally {
      setIsDeleting(false)
    }
  }

  async function onSubmit(values: CreateBotInput) {
    try {
      if (bot) {
        const result = await updateBot(bot.id, values)
        if (result.error !== undefined) {
          toast.add({
            type: "error",
            title: "Couldn't update bot",
            description: result.error,
          })
          return
        }
        toast.add({ type: "success", title: `${result.bot.name} updated` })
        setOpen(false)
        form.reset(botValues(result.bot))
        return
      }

      const result = await createBot(values)
      if (result.error !== undefined) {
        toast.add({
          type: "error",
          title: "Couldn't create bot",
          description: result.error,
        })
        return
      }
      toast.add({ type: "success", title: `${result.bot.name} is ready` })
      setOpen(false)
      form.reset(defaultValues())
    } catch {
      toast.add({
        type: "error",
        title: editing ? "Couldn't update bot" : "Couldn't create bot",
        description: "Something went wrong. Please try again.",
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger render={trigger} />}
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit bot" : "New bot"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Update its face, name, and job."
              : "Give it a face, a name, and a job to do."}
          </DialogDescription>
        </DialogHeader>

        <form id={formId} onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            <ToggleGroup
              aria-label="Bot presets"
              variant="outline"
              size="sm"
              spacing={1.5}
              className="w-full flex-wrap"
              value={presets.some((p) => p.job === job) ? [job] : []}
              onValueChange={applyPreset}
            >
              {presets.map((preset) => (
                <ToggleGroupItem key={preset.job} value={preset.job}>
                  {preset.job}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>

            <Field orientation="horizontal">
              <ChatAvatar seed={avatar} animated className="size-12" />
              <FieldContent>
                <FieldTitle>Face</FieldTitle>
                <FieldDescription>
                  Shuffle until you find one you like.
                </FieldDescription>
              </FieldContent>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => form.setValue("avatar", nanoid())}
              >
                <ShuffleIcon data-icon="inline-start" />
                Shuffle
              </Button>
            </Field>

            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`${formId}-name`}>Name</FieldLabel>
                  <Input
                    {...field}
                    id={`${formId}-name`}
                    placeholder="Ada"
                    autoComplete="off"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="job"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`${formId}-job`}>Job</FieldLabel>
                  <Input
                    {...field}
                    id={`${formId}-job`}
                    placeholder="Research assistant"
                    autoComplete="off"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />

            <Controller
              name="instructions"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`${formId}-instructions`}>
                    How it should work
                  </FieldLabel>
                  <Textarea
                    {...field}
                    value={field.value ?? ""}
                    id={`${formId}-instructions`}
                    placeholder="Answer briefly, cite sources, and ask before running anything destructive."
                    className="min-h-24 resize-none"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          </FieldGroup>
        </form>

        <DialogFooter>
          {bot && (
            <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
              <AlertDialogTrigger
                render={
                  <Button
                    type="button"
                    variant="destructive"
                    className="sm:mr-auto"
                    disabled={isSubmitting || isDeleting}
                  />
                }
              >
                Delete
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete {bot.name}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently deletes the bot and its chat.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={isDeleting}>
                    Cancel
                  </AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    disabled={isDeleting}
                    onClick={onDelete}
                  >
                    {isDeleting && <Spinner data-icon="inline-start" />}
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <DialogClose render={<Button type="button" variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            type="submit"
            form={formId}
            disabled={isSubmitting || isDeleting}
          >
            {isSubmitting && <Spinner data-icon="inline-start" />}
            {editing ? "Save changes" : "Create bot"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
