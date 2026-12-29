-- English versions of the texts administrators type for events and places.
--
-- texts_en holds only the texts that have English, under the name of the
-- column they translate, e.g. {"title": "New Year Dinner"}. Places can also
-- have "review_criteria": 4 names in slot order. A text missing in one
-- language is shown in the other. The names are kept outside restaurants.review_criteria,
-- because a change there restarts the public 멤버 평가 counts.
--
-- Order: apply this migration before the frontend that reads texts_en.
-- The previous frontend keeps working with it.
-- Access does not change: the table grants and policies cover the column.

BEGIN;

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS texts_en jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS texts_en jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_texts_en_check;
ALTER TABLE public.events ADD CONSTRAINT events_texts_en_check
  CHECK (jsonb_typeof(texts_en) = 'object' AND pg_column_size(texts_en) <= 65536);
ALTER TABLE public.restaurants DROP CONSTRAINT IF EXISTS restaurants_texts_en_check;
ALTER TABLE public.restaurants ADD CONSTRAINT restaurants_texts_en_check
  CHECK (jsonb_typeof(texts_en) = 'object' AND pg_column_size(texts_en) <= 65536);

COMMENT ON COLUMN public.events.texts_en IS
  'English texts for members who use the app in English, by column name. A text missing in one language is shown in the other.';
COMMENT ON COLUMN public.restaurants.texts_en IS
  'English texts for members who use the app in English, by column name (review_criteria: 4 names). A text missing in one language is shown in the other.';

COMMIT;
