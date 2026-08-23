"""
Module 5 (brought forward from Phase 2 since the user asked for it now):
Video Recommendations.

Two modes:

1. If a YOUTUBE_API_KEY is set (env var), we call the official YouTube Data
   API v3 `search.list` endpoint and return real video titles + working
   watch links for the struggled-on concept.
2. Otherwise (no key, offline, or the API call fails) we fall back to a
   plain YouTube *search* link built from the same query. It always
   resolves to real results in the user's browser, it just isn't
   pre-filtered to specific videos without an API key.
"""

from dataclasses import dataclass
from typing import List
from urllib.parse import quote_plus

import requests

import config


@dataclass
class VideoResult:
    title: str
    url: str
    is_direct_video: bool  # False => this is a search-results link, not one video


def _search_link(query: str) -> str:
    return f"https://www.youtube.com/results?search_query={quote_plus(query)}"


def _via_api(query: str, max_results: int) -> List[VideoResult]:
    resp = requests.get(
        "https://www.googleapis.com/youtube/v3/search",
        params={
            "part": "snippet",
            "q": query,
            "type": "video",
            "maxResults": max_results,
            "key": config.YOUTUBE_API_KEY,
            "safeSearch": "strict",
            "relevanceLanguage": "en",
        },
        timeout=5,
    )
    resp.raise_for_status()
    items = resp.json().get("items", [])
    results = []
    for item in items:
        video_id = item.get("id", {}).get("videoId")
        title = item.get("snippet", {}).get("title")
        if video_id and title:
            results.append(
                VideoResult(
                    title=title,
                    url=f"https://www.youtube.com/watch?v={video_id}",
                    is_direct_video=True,
                )
            )
    return results


def recommend_videos(topic: str, max_results: int = config.YOUTUBE_RESULTS_PER_QUERY) -> List[VideoResult]:
    query = f"{topic} explained"
    if config.YOUTUBE_API_KEY:
        try:
            results = _via_api(query, max_results)
            if results:
                return results
        except Exception:
            pass  # fall through to the search-link fallback below

    return [VideoResult(title=f'Search YouTube for "{topic}"', url=_search_link(query), is_direct_video=False)]
