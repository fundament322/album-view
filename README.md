# Album viewer

Read-only web application. Only the static interface and the publishing script are stored here. The publisher builds a separate encrypted edition. The deployment job validates the envelope, splits it into an index and media files and publishes the web directory. It does not need the reading key.

The browser opens the edition locally using the link fragment. No analytics, external scripts, fonts, or requests to the editor are necessary. Never commit a reading link, key, decrypted records, or personal documents. Do not enable external scripts on this origin.

Publishing runs on pushes to main, on demand and every four hours when scheduled Actions are available. An unsuccessful refresh leaves the previous edition in place.
