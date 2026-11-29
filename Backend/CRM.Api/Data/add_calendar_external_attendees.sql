CREATE TABLE IF NOT EXISTS public.calendar_event_external_attendees
(
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id uuid NOT NULL,
    email character varying(254) NOT NULL,
    invited_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_calendar_event_external_attendees_event
        FOREIGN KEY (event_id)
        REFERENCES public.calendar_events (id)
        ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_calendar_event_external_attendees
    ON public.calendar_event_external_attendees (event_id, email);
