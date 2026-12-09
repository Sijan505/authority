"use client";

import { deleteMyArticle, saveMyArticle } from "@/app/actions/contributor";
import { ConfirmDeleteButton, FieldSelect, Text, type DeleteProps } from "@/app/admin/forms";
import { FormMessage, PendingButton, useKeepValuesAction } from "@/components/forms";

type Option = { value: string; label: string };

export type MyArticleValues = {
  id?: string;
  title: string;
  excerpt: string;
  body: string;
  fieldId: string;
  tags: string;
  published: boolean;
};

/** The contributor's editor: no slug or byline fields, those are set for them. */
export function MyArticleForm({ values, fields }: { values: MyArticleValues; fields: Option[] }) {
  const [state, onSubmit, pending] = useKeepValuesAction(saveMyArticle);
  const e = state.errors ?? {};
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div className="ed-card space-y-6 p-5 sm:p-7">
        <Text name="title" label="Title" defaultValue={values.title} error={e.title} />
        <div className="grid gap-6 sm:grid-cols-2">
          <FieldSelect fields={fields} defaultValue={values.fieldId} error={e.fieldId} />
          <Text name="tags" label="Tags" defaultValue={values.tags} hint="Comma-separated, up to 10." error={e.tags} />
        </div>
        <Text name="excerpt" label="Summary" rows={3} defaultValue={values.excerpt} error={e.excerpt} hint="One or two sentences shown on the article list." />
        <Text name="body" label="Article" rows={18} defaultValue={values.body} error={e.body} hint="Plain text. Leave a blank line between paragraphs." />
      </div>

      <div className="ed-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" name="publish" defaultChecked={values.published} className="peer sr-only" />
          {/* A switch: off keeps a private draft, on publishes for everyone. */}
          <span
            aria-hidden="true"
            className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-line transition-colors peer-checked:bg-tika peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tika after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-paper after:shadow after:transition-transform peer-checked:after:translate-x-5"
          />
          <span>
            <span className="block font-medium">Publish</span>
            <span className="block text-[0.875rem] text-mute">Anyone can read it. Leave off to keep it as a private draft.</span>
          </span>
        </label>
        <PendingButton pending={pending} pendingLabel="Saving…" className="btn shrink-0 !rounded-full">
          Save article
        </PendingButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function DeleteMyArticleButton(props: DeleteProps) {
  return (
    <ConfirmDeleteButton
      {...props}
      action={deleteMyArticle}
      message={`Delete "${props.title}"? Its comments will be deleted too. This can't be undone.`}
    />
  );
}
