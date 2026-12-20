"use client";

import { deleteEvent, saveEvent } from "@/app/actions/events";
import { FieldError, FormMessage, PendingButton, useKeepValuesAction } from "@/components/forms";
import { EVENT_KINDS, eventKindKeys, type EventKindKey } from "@/lib/events";
import { ConfirmDeleteButton, Text } from "../forms";

export type EventValues = {
  id?: string;
  kind: EventKindKey;
  title: string;
  description: string;
  venue: string;
  city: string;
  startsAt: string;
  endsAt: string;
  capacity: string;
  published: boolean;
};

/** Create or edit an event. Times are typed in Nepal time. */
export function EventForm({ values, cities }: { values: EventValues; cities: string[] }) {
  const [state, onSubmit, pending] = useKeepValuesAction(saveEvent);
  const e = state.errors ?? {};
  const isNew = !values.id;
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {values.id && <input type="hidden" name="id" value={values.id} />}

      <fieldset>
        <legend className="label">Kind of event</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {eventKindKeys.map((k) => (
            <label key={k} className={`ev-kind-pick ${EVENT_KINDS[k].cls}`}>
              <input type="radio" name="kind" value={k} defaultChecked={values.kind === k} className="sr-only" />
              <span className="ev-dot" aria-hidden="true" />
              {EVENT_KINDS[k].label}
            </label>
          ))}
        </div>
        <FieldError id="e-kind" message={e.kind} />
      </fieldset>

      <Text name="title" label="Title" defaultValue={values.title} error={e.title} hint="e.g. Winter supper at Dwarika's" />
      <Text name="description" label="Details" rows={5} defaultValue={values.description} error={e.description} hint="What to expect, dress code, who's hosting. Members see this on the event page." />

      <div className="grid gap-6 sm:grid-cols-2">
        <Text name="venue" label="Venue" defaultValue={values.venue} error={e.venue} />
        <div>
          <label htmlFor="f-city" className="label">
            City
          </label>
          <input id="f-city" name="city" list="event-cities" defaultValue={values.city} className="input" maxLength={60} />
          <datalist id="event-cities">
            {cities.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <FieldError id="e-city" message={e.city} />
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <Text name="startsAt" type="datetime-local" label="Starts (Nepal time)" defaultValue={values.startsAt} error={e.startsAt} />
        <Text name="endsAt" type="datetime-local" label="Ends (optional)" defaultValue={values.endsAt} error={e.endsAt} />
      </div>

      <div className="max-w-xs">
        <Text name="capacity" type="number" label="Places (optional)" defaultValue={values.capacity} error={e.capacity} hint="Leave blank for no limit. When it's full, members can't say they're going." />
      </div>

      <div className="space-y-3">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="published" defaultChecked={values.published} className="h-4 w-4" />
          Published (shown to members on the calendar)
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="notify" defaultChecked={isNew} className="h-4 w-4" />
          Notify all members and admins now (in the app and on their phones)
        </label>
      </div>

      <FormMessage state={state} />
      <PendingButton pending={pending} pendingLabel="Saving…">
        Save event
      </PendingButton>
    </form>
  );
}

export function DeleteEventButton({ id, title, className }: { id: string; title: string; className?: string }) {
  return (
    <ConfirmDeleteButton
      id={id}
      title={title}
      className={className}
      action={deleteEvent}
      message={`Delete "${title}"? Everyone's "going" is removed too. This can't be undone.`}
    />
  );
}
