-- 會員有效期限：學員課程存取效期（顯示用，授權時由 grantCourse 延長，只增不減）。

ALTER TABLE users ADD COLUMN IF NOT EXISTS membership_expires_at timestamp;
