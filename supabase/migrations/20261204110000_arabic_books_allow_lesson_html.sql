-- The arabic-books bucket also holds the «رحلة ميمو» lesson pages (HTML), read only by approved accounts.
update storage.buckets set allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg', 'text/html'] where id = 'arabic-books';
