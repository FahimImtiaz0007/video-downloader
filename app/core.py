import yt_dlp
import os
import uuid
from typing import Dict, Any, List
from .models import VideoInfo, VideoFormat

class VideoDownloader:
    def __init__(self, download_dir: str = "temp"):
        self.download_dir = os.path.abspath(download_dir)
        if not os.path.exists(self.download_dir):
            os.makedirs(self.download_dir)

    def extract_info(self, url: str) -> VideoInfo:
        ydl_opts = {
            'quiet': True,
            'no_warnings': True,
            'skip_download': True,
        }
        
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            try:
                info = ydl.extract_info(url, download=False)
            except Exception as e:
                # Basic error handling, could be more granular
                print(f"Error extracting info: {e}") # Print to stdout for debug
                raise ValueError(f"Could not extract info: {str(e)}")

        formats_list: List[VideoFormat] = []
        
        # Process formats
        if 'formats' in info:
            for f in info['formats']:
                # Filter out some potentially unusable formats if needed
                # For now, we allow most, users can pick.
                # Ideally, we prioritize video+audio merged or specific high quality ones.
                # yt-dlp often returns many DASH formats (video only).
                # We want to present usable options.
                
                # Simple logic: Include if protocol is http/https (skip m3u8 for direct download simplicity if we want, 
                # but yt-dlp handles download, so we just need the ID to pass back).
                
                resolution = f.get('resolution') or f"{f.get('width')}x{f.get('height')}"
                if resolution == "None" or resolution == "Nonecond": resolution = "Audio Only" # approximation
                
                formats_list.append(VideoFormat(
                    format_id=f['format_id'],
                    ext=f['ext'],
                    resolution=resolution,
                    filesize=f.get('filesize'),
                    note=f.get('format_note'),
                    url=f.get('url') # Sometimes useful for direct links, but we use backend download
                ))
        
        # Deduplicate or sort? For now, raw list.
        # Reverse to show best quality first often helps, but yt-dlp sorts by quality usually.
        
        return VideoInfo(
            title=info.get('title', 'Unknown Title'),
            thumbnail=info.get('thumbnail', ''),
            duration=info.get('duration'),
            formats=formats_list,
            original_url=url,
            platform=info.get('extractor', 'unknown')
        )

    def download_video(self, url: str, format_id: str, needs_merge: bool = False) -> str:
        # Unique filename to prevent collisions handling concurrent users
        filename_base = str(uuid.uuid4())
        
        # Use absolute path to ensure reliability
        out_tmpl = os.path.join(self.download_dir, f"{filename_base}.%(ext)s")
        
        # Prepare format selector
        # If merging is requested (for video), we try to fetch video+bestaudio
        # We assume format_id is the VIDEO stream user selected.
        if needs_merge:
            # "format_id+bestaudio" tells yt-dlp to download the specific video stream AND best audio
            # "/best" is a fallback if the combination isn't possible (though unlikely for valid IDs)
            # We also specify merge_output_format to ensure we get a standard container (mp4)
            format_selector = f"{format_id}+bestaudio/best"
            ydl_opts = {
                'format': format_selector,
                'outtmpl': out_tmpl,
                'quiet': True,
                'no_warnings': True,
                'merge_output_format': 'mp4', # Force merge to mp4
                'restrictfilenames': True, # Ensure ASCII-only filenames for intermediate files
                'windowsfilenames': True, # Enforce Windows-compatible filenames
            }
        else:
            # Just download what was asked (likely audio only or specific file)
            format_selector = format_id
            ydl_opts = {
                'format': format_selector,
                'outtmpl': out_tmpl,
                'quiet': True,
                'no_warnings': True,
                'restrictfilenames': True,
                'windowsfilenames': True,
            }

        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            try:
                info = ydl.extract_info(url, download=True)
                if 'requested_downloads' in info:
                    filepath = info['requested_downloads'][0]['filepath']
                else:
                    filepath = ydl.prepare_filename(info)
                
                return filepath
            except Exception as e:
                err_msg = str(e)
                # Check if it is an ffmpeg/merging error
                if "ffmpeg" in err_msg.lower() or "merge" in err_msg.lower():
                    # Fallback strategy: Download best single file (usually 720p)
                    # This limits quality but works without ffmpeg
                    print("FFmpeg not found. Falling back to 'best' format.")
                    
                    fallback_opts = {
                        'format': 'best',
                        'outtmpl': out_tmpl,
                        'quiet': True,
                        'no_warnings': True,
                    }
                    
                    with yt_dlp.YoutubeDL(fallback_opts) as ydl_fallback:
                        info = ydl_fallback.extract_info(url, download=True)
                        if 'requested_downloads' in info:
                            filepath = info['requested_downloads'][0]['filepath']
                        else:
                            filepath = ydl_fallback.prepare_filename(info)
                        return filepath

                raise RuntimeError(f"Download failed: {err_msg}")
