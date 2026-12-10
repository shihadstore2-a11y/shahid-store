-- Independent WhatsApp Logs table (Single Source of Truth for Shahid-Store)
CREATE TABLE IF NOT EXISTS public.whatsapp_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL DEFAULT '7a3c8e14-6b92-4f8e-9d21-4c5e7b8a9f01',
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  provider_msg_id TEXT,
  error_message TEXT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT whatsapp_logs_order_type_unique UNIQUE (order_id, type)
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_phone_cooldown
  ON public.whatsapp_logs (store_id, phone, type, sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_order_id
  ON public.whatsapp_logs (order_id);

CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_store_type_status
  ON public.whatsapp_logs (store_id, type, status, sent_at DESC);

ALTER TABLE public.whatsapp_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'whatsapp_logs'
      AND policyname = 'Admins can read whatsapp_logs'
  ) THEN
    CREATE POLICY "Admins can read whatsapp_logs"
      ON public.whatsapp_logs
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.admin_users au
          WHERE au.user_id = auth.uid()
            AND au.is_active = true
        )
      );
  END IF;
END $$;
