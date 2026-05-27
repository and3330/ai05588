---
name: Email template rendering
description: When admins author HTML email templates with {{var}} substitution, escape text vars and allow-list raw-HTML vars.
---

Rule: in any `{{var}}` substitution engine for admin-authored email HTML, **HTML-escape values by default**. Only a small, named allow-list of variables (`credentialsBlock`, `courseListHtml`, `footer`) may be injected raw because they are server-built HTML fragments.

**Why:** even though the template body is admin-authored (trusted), variable *values* like `name`, `email`, or `planTitle` originate from end users. Without escaping, a user-controlled `name` such as `<script>...</script>` becomes XSS in webmail clients that render scripts and breaks layout everywhere else.

**How to apply:** when adding any new template variable to the welcome-email engine (or any similar template system), default to escaping. Only add it to the raw-HTML allow-list if its value is built by trusted server code, never by user input.
