import { useState } from 'react';
import { Instagram, Youtube, Facebook, ArrowRight, Loader2, Link2, ShieldAlert, ShieldCheck, BadgeCheck } from 'lucide-react';
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

// Interfaces matching backend
interface Format {
    resolution: string;
    filesize: number;
    ext: string;
    format_id: string;
    video_ext: string;
    audio_ext: string;
    vcodec: string;
    acodec: string;
}

interface VideoInfo {
    title: string;
    thumbnail: string;
    duration: number;
    formats: Format[];
    original_url: string;
}

function App() {
    const [url, setUrl] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [downloadingFormatId, setDownloadingFormatId] = useState<string | null>(null);

    const formatTime = (seconds: number) => {
        if (!seconds) return 'Unknown duration';
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const formatSize = (bytes: number) => {
        if (!bytes) return 'Unknown size';
        const mb = bytes / (1024 * 1024);
        return `${mb.toFixed(1)} MB`;
    };

    const sortFormats = (formats: Format[]) => {
        // Custom sort priority could go here. Backend usually gives good order, but we can refine.
        return formats;
    };

    const handleAnalyze = async () => {
        if (!url) {
            setError('Please enter a valid URL');
            return;
        }
        setIsLoading(true);
        setError(null);
        setVideoInfo(null);

        try {
            const response = await fetch('/api/extract-info', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url, format_id: '' })
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.detail || 'Failed to fetch video info');
            }

            const data = await response.json();
            setVideoInfo(data);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleDownload = async (formatId: string, resolution: string) => {
        setDownloadingFormatId(formatId);

        // Determine merge necessity logic (similar to JS)
        // If it's pure audio or a complete file, no merge. 
        // Usually standard logic: if resolution != 'Audio Only', we might need merge if streaming.
        // For simplicity, passing true for video formats to be safe, or relying on backend intelligence.
        // The previous JS code said: needsMerge = resStr !== 'Audio Only';
        const needsMerge = resolution !== 'Audio Only';

        try {
            const response = await fetch('/api/download', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    url: videoInfo?.original_url,
                    format_id: formatId,
                    needs_merge: needsMerge
                })
            });

            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.detail || 'Download failed');
            }

            const disposition = response.headers.get('Content-Disposition');
            let filename = 'video.mp4';
            if (disposition && disposition.indexOf('attachment') !== -1) {
                const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
                const matches = filenameRegex.exec(disposition);
                if (matches != null && matches[1]) {
                    filename = matches[1].replace(/['"]/g, '');
                }
            }

            const blob = await response.blob();
            const blobUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(blobUrl);

        } catch (err: any) {
            alert('Error downloading: ' + err.message);
        } finally {
            setDownloadingFormatId(null);
        }
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-8 overflow-hidden relative">
            {/* Background Elements */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-primary/10 rounded-full blur-[120px] -z-10 pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-[800px] h-[600px] bg-accent/5 rounded-full blur-[100px] -z-10 pointer-events-none" />

            <main className="w-full max-w-4xl flex flex-col items-center z-10 animate-fade-in">

                {/* Hero Section */}
                <div className="mb-12 text-center">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/20 bg-primary/5 text-primary text-sm font-medium mb-8 animate-pulse-glow backdrop-blur-sm">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                        </span>
                        Free Video Downloader
                    </div>

                    <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 leading-tight">
                        <span className="text-gradient">Download</span> Videos
                    </h1>

                    <p className="text-muted-foreground text-lg md:text-xl max-w-2xl mx-auto leading-relaxed">
                        Paste a video link and download in your preferred quality.
                        Fast, free, and no registration required.
                    </p>
                </div>

                {/* Platform Icons */}
                <div className="flex flex-wrap justify-center gap-4 mb-12">
                    {[
                        { name: 'YouTube', icon: Youtube, color: 'text-red-500' },
                        { name: 'Instagram', icon: Instagram, color: 'text-pink-500' },
                        { name: 'Facebook', icon: Facebook, color: 'text-blue-500' },
                        { name: 'TikTok', icon: null, color: 'text-teal-400' },
                    ].map((platform) => (
                        <div key={platform.name} className="flex items-center gap-2 px-6 py-3 rounded-full bg-card/50 border border-white/5 backdrop-blur-sm hover:bg-white/10 transition-colors cursor-default">
                            {platform.icon ? <platform.icon className={cn("w-5 h-5", platform.color)} /> : null}
                            {/* Fallback for TikTok icon if lucide doesn't have it standard or just text */}
                            {!platform.icon && platform.name === 'TikTok' && (
                                <svg className={cn("w-5 h-5", platform.color)} viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                                </svg>
                            )}
                            <span className="text-sm font-medium">{platform.name}</span>
                        </div>
                    ))}
                </div>

                {/* Input Area */}
                <div className="w-full max-w-2xl relative mb-8 group">
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/20 to-accent/20 rounded-2xl blur-xl group-hover:blur-2xl transition-all opacity-50 duration-500" />
                    <div className="relative flex items-center bg-card/80 backdrop-blur-xl border border-white/10 rounded-2xl p-2 shadow-2xl transition-all focus-within:ring-2 focus-within:ring-primary/50 focus-within:border-primary/50">
                        <Link2 className="w-5 h-5 text-muted-foreground ml-4 shrink-0" />
                        <input
                            type="url"
                            placeholder="Paste video URL from YouTube, Instagram, Facebook, X..."
                            className="flex-1 bg-transparent border-none text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-0 px-4 py-3 text-lg"
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleAnalyze()}
                        />
                        <button
                            onClick={handleAnalyze}
                            disabled={isLoading}
                            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-6 py-3 rounded-xl transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed min-w-[140px] justify-center shadow-button"
                        >
                            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                                <>
                                    <span>Get Video</span>
                                    <ArrowRight className="w-4 h-4" />
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="w-full max-w-2xl p-4 mb-8 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive flex items-center gap-3 animate-slide-in-right">
                        <ShieldAlert className="w-5 h-5" />
                        <p>{error}</p>
                    </div>
                )}

                {/* Results Area */}
                {videoInfo && (
                    <div className="w-full max-w-2xl animate-fade-in">
                        <div className="bg-card/50 backdrop-blur-md border border-white/10 rounded-2xl overflow-hidden shadow-card">
                            <div className="p-6">
                                <div className="flex flex-col sm:flex-row gap-6 mb-8">
                                    <div className="relative group shrink-0">
                                        <img src={videoInfo.thumbnail} alt="Thumbnail" className="w-full sm:w-48 aspect-video object-cover rounded-lg shadow-lg" />
                                        <div className="absolute inset-0 bg-black/20 group-hover:bg-black/0 transition-colors rounded-lg" />
                                    </div>
                                    <div className="flex-1 min-w-0 py-2">
                                        <h3 className="text-xl font-bold leading-snug mb-2 line-clamp-2">{videoInfo.title}</h3>
                                        <div className="flex items-center gap-2 text-muted-foreground text-sm">
                                            <span className="bg-white/5 px-2 py-1 rounded text-xs border border-white/5">Duration: {formatTime(videoInfo.duration)}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    {sortFormats(videoInfo.formats).length === 0 ? (
                                        <p className="text-center text-muted-foreground py-4">No downloadable formats found.</p>
                                    ) : (
                                        videoInfo.formats.map((fmt) => (
                                            <div key={fmt.format_id} className="flex items-center justify-between p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 transition-colors group">
                                                <div className="flex flex-col">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-mono font-bold text-primary">{fmt.resolution || 'Audio Only'}</span>
                                                        <span className="text-xs uppercase bg-white/10 px-1.5 py-0.5 rounded text-muted-foreground">{fmt.ext}</span>
                                                    </div>
                                                    <span className="text-xs text-muted-foreground mt-1">{formatSize(fmt.filesize)}</span>
                                                </div>
                                                <button
                                                    onClick={() => handleDownload(fmt.format_id, fmt.resolution)}
                                                    disabled={downloadingFormatId !== null}
                                                    className="px-4 py-2 rounded-lg bg-secondary hover:bg-secondary/80 text-secondary-foreground text-sm font-medium transition-colors disabled:opacity-50 min-w-[100px] text-center"
                                                >
                                                    {downloadingFormatId === fmt.format_id ? 'Loading...' : 'Download'}
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Footer */}
                <div className="mt-20 text-center">
                    <div className="inline-flex items-center gap-2 text-warning font-semibold mb-4 px-4 py-2 rounded-full bg-warning/10 border border-warning/20">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Legal Disclaimer</span>
                    </div>
                    <p className="text-muted-foreground text-sm max-w-xl mx-auto mb-8 leading-relaxed">
                        This service is for downloading public, non-copyrighted content only.
                        Users are solely responsible for ensuring they have the right to download any content.
                        We do not store any downloaded media.
                    </p>
                    <div className="flex flex-wrap justify-center gap-6 text-xs text-muted-foreground/60">
                        {['No private content', 'No DRM bypass', 'No copyright infringement'].map((item) => (
                            <span key={item} className="flex items-center gap-1.5">
                                <BadgeCheck className="w-3 h-3" />
                                {item}
                            </span>
                        ))}
                    </div>
                </div>

            </main>
        </div>
    );
}

export default App
