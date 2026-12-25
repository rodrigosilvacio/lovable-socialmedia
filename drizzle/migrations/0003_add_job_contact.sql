ALTER TABLE public.jobs ADD COLUMN contact text;
ALTER TABLE public.jobs ADD CONSTRAINT jobs_contact_length CHECK (contact IS NULL OR char_length(contact) <= 254);
GRANT INSERT (contact), UPDATE (contact) ON public.jobs TO authenticated;