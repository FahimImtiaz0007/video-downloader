import os
import asyncio
import logging

logger = logging.getLogger("uvicorn")

async def cleanup_file(path: str, delay: int = 0):
    """
    Deletes the file at `path` after `delay` seconds.
    Used as a background task after file download response.
    """
    if delay > 0:
        await asyncio.sleep(delay)
    
    # Retry a few times for Windows file locks
    for i in range(3):
        try:
            if os.path.exists(path):
                os.remove(path)
                logger.info(f"Cleaned up temp file: {path}")
                break
        except PermissionError:
            logger.warning(f"File locked, retrying cleanup in 2s: {path}")
            await asyncio.sleep(2)
        except Exception as e:
            logger.error(f"Error cleaning up file {path}: {e}")
            break
