BEGIN;

ALTER TABLE public.payment
    ADD COLUMN IF NOT EXISTS payment_method varchar(40);

ALTER TABLE public.payment
    DROP CONSTRAINT IF EXISTS payment_card_number_key;

DROP INDEX IF EXISTS public.payment_card_number_key;

UPDATE public.payment
SET card_number = CASE
    WHEN card_number ~ '^\*{4}[0-9]{4}$' THEN card_number
    WHEN length(regexp_replace(card_number, '[^0-9]', '', 'g')) >= 4
        THEN '****' || right(regexp_replace(card_number, '[^0-9]', '', 'g'), 4)
    ELSE NULL
END
WHERE card_number IS NOT NULL;

UPDATE public.payment
SET payment_method = 'card'
WHERE payment_method IS NOT NULL AND payment_method <> 'card';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'payment_payment_method_check'
          AND conrelid = 'public.payment'::regclass
    ) THEN
        ALTER TABLE public.payment
            ADD CONSTRAINT payment_payment_method_check
            CHECK (payment_method IS NULL OR payment_method = 'card');
    END IF;
END
$$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.payment
        WHERE user_id IS NOT NULL
        GROUP BY user_id
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'payment contains multiple rows for a user; resolve duplicates before applying the one-payment-per-user rule';
    END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS payment_user_id_key
    ON public.payment (user_id)
    WHERE user_id IS NOT NULL;

INSERT INTO public.type_of_billing (id, name, price)
VALUES (1, 'Gold', 20), (2, 'Premium', 45)
ON CONFLICT (id) DO UPDATE
SET name = EXCLUDED.name, price = EXCLUDED.price;

COMMIT;
