---
name: ARK generation result URL archival
description: ARK image/video result URLs are temporary signed links (~24h); must re-upload to Bunny at completion or history records go dead.
---

Rule: never persist ARK-returned media URLs directly in generation_history.resultUrls — archive to Bunny (permanent CDN URL) at completion time, falling back to the source URL only if archival fails.

**Why:** ARK signed URLs expire in roughly a day; every stored record became unopenable (broken thumbnails, dead video links) for both students and admins. Records created before the archival fix are unrecoverable — the source files are gone from ARK.

**How to apply:** any new generation pipeline (image, video, future audio) must route results through the archival helper before writing resultUrls / responding to the client. Archival must be fail-open (return source URL) so a storage hiccup never triggers a wrongful credit refund of a successful generation.
