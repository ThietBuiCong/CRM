CREATE TABLE IF NOT EXISTS public.file_attachments
(
    id uuid PRIMARY KEY,
    workspace_id uuid NULL REFERENCES public.workspaces (id) ON DELETE CASCADE,
    uploaded_by uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
    entity_type character varying(30) NOT NULL,
    entity_id uuid NOT NULL,
    file_name character varying(255) NOT NULL,
    content_type character varying(255) NOT NULL,
    size bigint NOT NULL CHECK (size > 0),
    storage_provider character varying(30) NOT NULL DEFAULT 'local',
    storage_key character varying(1024) NOT NULL,
    storage_url character varying(2048) NOT NULL,
    created_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_file_attachments_entity_type
        CHECK (entity_type IN ('avatar', 'task', 'opportunity', 'calendar_event')),
    CONSTRAINT ck_file_attachments_avatar_workspace
        CHECK ((entity_type = 'avatar' AND workspace_id IS NULL) OR
               (entity_type <> 'avatar' AND workspace_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_file_attachments_entity
    ON public.file_attachments (entity_type, entity_id, created_at);

CREATE INDEX IF NOT EXISTS idx_file_attachments_workspace
    ON public.file_attachments (workspace_id);
