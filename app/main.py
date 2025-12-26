from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import os

from .core import VideoDownloader
from .models import VideoInfo, DownloadRequest
from .utils import cleanup_file

app = FastAPI(title="Video Downloader")

# Setup CORS (Allow all for development convenience, strict in prod)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure temp directory exists
DOWNLOAD_DIR = "temp"
video_downloader = VideoDownloader(download_dir=DOWNLOAD_DIR)

# Mount static files
app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
async def read_root():
    return FileResponse("static/index.html")

@app.post("/api/extract-info", response_model=VideoInfo)
async def extract_info(request: DownloadRequest):
    try:
        info = video_downloader.extract_info(request.url)
        return info
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail="Internal Server Error")

@app.post("/api/download")
async def download_video(request: DownloadRequest, background_tasks: BackgroundTasks):
    try:
        # Download logic
        file_path = video_downloader.download_video(request.url, request.format_id, request.needs_merge)
        
        if not os.path.exists(file_path):
            raise HTTPException(status_code=500, detail="Download failed, file not found.")
            
        filename = os.path.basename(file_path)
        
        # Schedule cleanup
        # We need to cleanup after response is sent. 
        # FileResponse takes care of streaming.
        # We add a background task to delete it.
        # Note: Large files might take time to stream. The background task starts AFTER response is sent? 
        # Actually in FastAPI BackgroundTasks run *after* the response is sent. 
        # But we need to make sure we don't delete it *while* it's streaming if the stream is slow?
        # FileResponse streams. If we delete immediately after response usually it might be locked or issues on Windows.
        # Let's add a small delay to be safe, or rely on OS file locks preventing delete until handle closed.
        
        background_tasks.add_task(cleanup_file, file_path, delay=60) # 60 seconds grace period after stream finishes (roughly)
        
        return FileResponse(
            path=file_path, 
            filename=filename, 
            media_type='application/octet-stream'
        )
        
    except RuntimeError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Server Error: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
