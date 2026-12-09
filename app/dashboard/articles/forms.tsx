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
      <Text name="title" label="Title" defaultValue={values.title} error={e.title} />
      <div className="grid gap-6 sm:grid-cols-2">
        <FieldSelect fields={fields} defaultValue={values.fieldId} error={e.fieldId} />
        <Text name="tags" label="Tags" defaultValue={values.tags} hint="Comma-separated, up to 10." error={e.tags} />
      </div>
      <Text name="excerpt" label="Summary" rows={3} defaultValue={values.excerpt} error={e.excerpt} hint="One or two sentences shown on the article list." />
      <Text name="body" label="Article" rows={18} defaultValue={values.body} error={e.body} hint="Plain text. Leave a blank line between paragraphs." />
      <label className="flex items-center gap-2">
        <input type="checkbox" name="publish" defaultChecked={values.published} className="h-4 w-4" />
        Publish (anyone can read it). Leave unticked to keep it as a private draft.
      </label>
      <FormMessage state={state} />
      <PendingButton pending={pending} pendingLabel="Saving…">
        Save article
      </PendingButton>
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
