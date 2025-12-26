from pydantic import BaseModel
from typing import List, Optional

class VideoFormat(BaseModel):
    format_id: str
    ext: str
    resolution: Optional[str] = "Unknown"
    filesize: Optional[float] = 0
    note: Optional[str] = None
    url: Optional[str] = None

class VideoInfo(BaseModel):
    title: str
    thumbnail: str
    duration: Optional[float] = 0
    formats: List[VideoFormat]
    original_url: str
    platform: str

class DownloadRequest(BaseModel):
    url: str
    format_id: str
    needs_merge: bool = False
