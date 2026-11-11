# Video thumbnails

This local Strapi plugin generates a JPEG thumbnail for each uploaded video, stores the thumbnail with the configured upload provider, and exposes its URL as `thumbnail` on the media file API response. The plugin also adds a **Video thumbnails** admin page where an administrator can create or recreate thumbnails for existing videos.

FFmpeg must be installed and available on the server's `PATH`. Set `FFMPEG_PATH` if the executable is installed at a non-standard location. Video sources on remote providers must use HTTPS and resolve exclusively to public IP addresses; redirects are not followed. Remote downloads are limited to 5 GB.
