-- ============================================================================
-- Satu Persen Blog Automation — Supabase PostgreSQL Schema
-- Jalankan file ini di Supabase SQL Editor (idempotent / aman dijalankan ulang).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper function untuk memperbarui kolom updated_at otomatis
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. Tabel topic_queue: Antrean topik berikutnya + alasan pemilihan + Safety Gate
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.topic_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  primary_keyword TEXT NOT NULL,
  search_intent TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('kesehatan_mental', 'pengembangan_diri', 'perusahaan')
  ),
  reason_selected TEXT NOT NULL,
  target_service_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (
    status IN ('queued', 'processing', 'completed', 'held', 'skipped_duplicate')
  ),
  risk_level TEXT NOT NULL DEFAULT 'normal' CHECK (
    risk_level IN ('normal', 'high_risk')
  ),
  hold_reason TEXT,
  duplicate_of_url TEXT,
  priority INTEGER NOT NULL DEFAULT 100,
  scheduled_for DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_topic_queue_status_priority
  ON public.topic_queue (status, priority ASC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_topic_queue_category
  ON public.topic_queue (category);

DROP TRIGGER IF EXISTS trg_topic_queue_updated_at ON public.topic_queue;
CREATE TRIGGER trg_topic_queue_updated_at
  BEFORE UPDATE ON public.topic_queue
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 2. Tabel automation_runs: Riwayat eksekusi, durasi, biaya, state langkah, error
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.automation_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('scheduled', 'manual')),
  status TEXT NOT NULL DEFAULT 'running' CHECK (
    status IN ('running', 'success', 'held', 'failed')
  ),
  topic_id UUID REFERENCES public.topic_queue(id) ON DELETE SET NULL,
  article_id UUID,
  model_name TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
  current_step INTEGER NOT NULL DEFAULT 0 CHECK (current_step BETWEEN 0 AND 6),
  step_logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  pipeline_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  input_tokens INTEGER NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens INTEGER NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  grounding_queries INTEGER NOT NULL DEFAULT 0 CHECK (grounding_queries >= 0),
  estimated_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
  estimated_cost_idr INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_automation_runs_started_at
  ON public.automation_runs (started_at DESC);

CREATE INDEX IF NOT EXISTS idx_automation_runs_trigger_status
  ON public.automation_runs (trigger_type, status);

DROP TRIGGER IF EXISTS trg_automation_runs_updated_at ON public.automation_runs;
CREATE TRIGGER trg_automation_runs_updated_at
  BEFORE UPDATE ON public.automation_runs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 3. Tabel articles: Artikel jadi lengkap (SEO, AEO, GEO, HTML, Markdown, Audit)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID REFERENCES public.automation_runs(id) ON DELETE SET NULL,
  topic_id UUID REFERENCES public.topic_queue(id) ON DELETE SET NULL,
  trigger_type TEXT NOT NULL DEFAULT 'manual' CHECK (
    trigger_type IN ('scheduled', 'manual')
  ),
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (
    category IN ('kesehatan_mental', 'pengembangan_diri', 'perusahaan')
  ),
  status TEXT NOT NULL DEFAULT 'siap_ditinjau' CHECK (
    status IN ('siap_ditinjau', 'ditahan')
  ),
  title TEXT NOT NULL,
  meta_title TEXT NOT NULL,
  meta_description TEXT NOT NULL,
  primary_keyword TEXT NOT NULL,
  search_intent TEXT NOT NULL,
  keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  direct_answer TEXT NOT NULL,
  key_takeaways JSONB NOT NULL DEFAULT '[]'::jsonb,
  sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  faq JSONB NOT NULL DEFAULT '[]'::jsonb,
  references_list JSONB NOT NULL DEFAULT '[]'::jsonb,
  internal_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  hero_image_url TEXT,
  hero_image_credit TEXT,
  hero_image_alt TEXT NOT NULL,
  hero_image_caption TEXT,
  json_ld JSONB NOT NULL DEFAULT '{}'::jsonb,
  author_name TEXT NOT NULL,
  reviewer_name TEXT NOT NULL DEFAULT '[menunggu peninjau dari Satu Persen]',
  has_crisis_disclaimer BOOLEAN NOT NULL DEFAULT FALSE,
  word_count INTEGER NOT NULL DEFAULT 0 CHECK (word_count >= 0),
  reading_time_minutes INTEGER NOT NULL DEFAULT 1 CHECK (reading_time_minutes >= 1),
  content_html TEXT NOT NULL,
  content_markdown TEXT NOT NULL,
  seo_score INTEGER NOT NULL DEFAULT 0 CHECK (seo_score BETWEEN 0 AND 100),
  aeo_score INTEGER NOT NULL DEFAULT 0 CHECK (aeo_score BETWEEN 0 AND 100),
  geo_score INTEGER NOT NULL DEFAULT 0 CHECK (geo_score BETWEEN 0 AND 100),
  audit_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  revision_count INTEGER NOT NULL DEFAULT 0 CHECK (revision_count >= 0),
  hold_reason TEXT,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_articles_published_at
  ON public.articles (published_at DESC);

CREATE INDEX IF NOT EXISTS idx_articles_category_status
  ON public.articles (category, status);

CREATE INDEX IF NOT EXISTS idx_articles_trigger_type
  ON public.articles (trigger_type);

DROP TRIGGER IF EXISTS trg_articles_updated_at ON public.articles;
CREATE TRIGGER trg_articles_updated_at
  BEFORE UPDATE ON public.articles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Tautkan foreign key automation_runs.article_id -> articles.id (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'fk_automation_runs_article_id'
  ) THEN
    ALTER TABLE public.automation_runs
      ADD CONSTRAINT fk_automation_runs_article_id
      FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE SET NULL;
  END IF;
END $$;

-- ============================================================================
-- 4. Tabel existing_blog_posts: Cache URL blog Satu Persen dari sitemap.xml
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.existing_blog_posts (
  url TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  inferred_title TEXT NOT NULL,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_existing_blog_posts_slug
  ON public.existing_blog_posts (slug);

-- ============================================================================
-- 5. Tabel demo_rate_limits: Batas pemakaian harian tombol "Jalankan sekarang"
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.demo_rate_limits (
  id TEXT PRIMARY KEY,
  client_key TEXT NOT NULL,
  run_date DATE NOT NULL,
  run_count INTEGER NOT NULL DEFAULT 0 CHECK (run_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_demo_rate_limits_date
  ON public.demo_rate_limits (run_date);

DROP TRIGGER IF EXISTS trg_demo_rate_limits_updated_at ON public.demo_rate_limits;
CREATE TRIGGER trg_demo_rate_limits_updated_at
  BEFORE UPDATE ON public.demo_rate_limits
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Keamanan: Aktifkan Row Level Security (RLS) di semua tabel.
-- Aplikasi hanya mengakses database di server menggunakan SUPABASE_SERVICE_ROLE_KEY
-- (yang secara default melewati RLS), sehingga anon key publik tidak dapat
-- membaca/mengubah data langsung dari browser.
-- ============================================================================
ALTER TABLE public.topic_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.existing_blog_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demo_rate_limits ENABLE ROW LEVEL SECURITY;
