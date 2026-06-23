-- 補助申辦資料：學員依三步驟流程送出的統編與 smebiz 註冊密碼（加密落地）。

CREATE TABLE IF NOT EXISTS subsidy_applications (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tax_id text NOT NULL,
  company_name text,
  category text NOT NULL DEFAULT '',
  smebiz_password_enc text NOT NULL,
  status text NOT NULL DEFAULT 'submitted',
  note text,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS subsidy_applications_user_id_idx
  ON subsidy_applications (user_id);
