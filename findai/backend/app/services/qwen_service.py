"""Qwen AI case assistant — generates summaries, priorities, and checklists.

Gracefully handles missing API credentials by returning informative fallback messages.
"""

from __future__ import annotations

import logging
from typing import Optional

import httpx

from app.config import settings

logger = logging.getLogger(__name__)

DASHSCOPE_CHAT_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions"

# ─── Prompt Templates ────────────────────────────────────────

_SYSTEM_PROMPT = (
    "You are FindAI Case Assistant, an AI tool that helps authorized personnel "
    "with missing-person case analysis. You provide case summaries, priority "
    "recommendations, and investigation checklists. You NEVER confirm identity, "
    "override human verification, auto-contact families, or make enforcement decisions."
)

_PROMPT_TEMPLATES = {
    "summary": (
        "Generate a concise case summary for the following missing-person case:\n\n"
        "Name: {name}\nAge: {age}\nGender: {gender}\n"
        "Last seen: {last_seen_location} at {last_seen_time}\n"
        "City: {city}\nDescription: {description}\n"
        "Status: {status}\n\n"
        "Provide: CASE SUMMARY, KEY INFORMATION, and RECOMMENDED AUTHORIZED ACTIONS."
    ),
    "priority": (
        "Analyze the urgency of this missing-person case and recommend a priority level:\n\n"
        "Name: {name}\nAge: {age}\nGender: {gender}\n"
        "Last seen: {last_seen_location} at {last_seen_time}\n"
        "City: {city}\nDescription: {description}\n"
        "Status: {status}\nTime since last seen: {time_since}\n\n"
        "Consider: age vulnerability, time elapsed, environmental factors.\n"
        "Output: PRIORITY LEVEL (Critical/High/Medium/Low) with reasoning."
    ),
    "checklist": (
        "Generate an investigation checklist for this missing-person case:\n\n"
        "Name: {name}\nAge: {age}\nGender: {gender}\n"
        "Last seen: {last_seen_location} at {last_seen_time}\n"
        "City: {city}\nDescription: {description}\n\n"
        "Provide 8-10 actionable investigation steps for authorized personnel."
    ),
    "explain": (
        "Explain why this case may require urgent attention:\n\n"
        "Name: {name}\nAge: {age}\nGender: {gender}\n"
        "Last seen: {last_seen_location} at {last_seen_time}\n"
        "City: {city}\nDescription: {description}\n"
        "Status: {status}\n\n"
        "Highlight risk factors and recommended escalation."
    ),
}


def _format_case_context(case_data: dict) -> dict:
    """Prepare template variables from case data."""
    from datetime import datetime, timezone
    last_seen = case_data.get("last_seen_time")
    time_since = "Unknown"
    if last_seen:
        if isinstance(last_seen, str):
            try:
                last_seen = datetime.fromisoformat(last_seen)
            except Exception:
                last_seen = None
        if last_seen:
            delta = datetime.now(timezone.utc) - last_seen.replace(tzinfo=last_seen.tzinfo or timezone.utc)
            hours = delta.total_seconds() / 3600
            time_since = f"{hours:.1f} hours ago"

    return {
        "name": case_data.get("name", "Unknown"),
        "age": case_data.get("age", "Unknown"),
        "gender": case_data.get("gender", "Unknown"),
        "last_seen_location": case_data.get("last_seen_location", "Unknown"),
        "last_seen_time": str(last_seen) if last_seen else "Unknown",
        "city": case_data.get("city", "Unknown"),
        "description": case_data.get("description", "None"),
        "status": case_data.get("status", "MISSING"),
        "time_since": time_since,
    }


async def call_qwen(
    case_data: dict,
    request_type: str = "summary",
) -> dict:
    """Call Qwen API and return structured result.

    Returns: {"content": str, "model_used": str|None, "error": str|None}
    """
    if not settings.dashscope_api_key:
        return {
            "content": _fallback_response(request_type, case_data),
            "model_used": None,
            "error": None,
            "fallback": True,
        }

    template = _PROMPT_TEMPLATES.get(request_type, _PROMPT_TEMPLATES["summary"])
    context = _format_case_context(case_data)
    user_prompt = template.format(**context)

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                DASHSCOPE_CHAT_URL,
                headers={
                    "Authorization": f"Bearer {settings.dashscope_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.qwen_model,
                    "messages": [
                        {"role": "system", "content": _SYSTEM_PROMPT},
                        {"role": "user", "content": user_prompt},
                    ],
                    "temperature": 0.7,
                    "max_tokens": 1500,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            content = data["choices"][0]["message"]["content"]
            return {
                "content": content,
                "model_used": data.get("model", settings.qwen_model),
                "error": None,
                "fallback": False,
            }
    except httpx.HTTPStatusError as e:
        logger.error(f"Qwen API error: {e.response.status_code}")
        return {
            "content": _fallback_response(request_type, case_data),
            "model_used": None,
            "error": f"Qwen API returned {e.response.status_code}",
            "fallback": True,
        }
    except Exception as e:
        logger.error(f"Qwen call failed: {e}")
        return {
            "content": _fallback_response(request_type, case_data),
            "model_used": None,
            "error": str(e),
            "fallback": True,
        }


def _fallback_response(request_type: str, case_data: dict) -> str:
    """Generate a basic local response when Qwen is unavailable."""
    name = case_data.get("name", "Unknown Person")
    age = case_data.get("age", "Unknown")
    location = case_data.get("last_seen_location", "Unknown location")

    if request_type == "summary":
        return (
            f"CASE SUMMARY\n\n"
            f"Missing Person: {name}, Age {age}\n"
            f"Last Seen: {location}\n\n"
            f"KEY INFORMATION\n"
            f"• Case is currently active\n"
            f"• All registered channels should be monitored\n\n"
            f"RECOMMENDED AUTHORIZED ACTIONS\n"
            f"• Review camera feeds in the area\n"
            f"• Coordinate with local authorities\n"
            f"• Update case details as new information arrives\n\n"
            f"Note: Qwen AI is currently unavailable. This is a template response."
        )
    elif request_type == "priority":
        return (
            f"PRIORITY ASSESSMENT\n\n"
            f"Person: {name}, Age {age}\n"
            f"Assessment: Unable to perform full AI analysis.\n"
            f"Recommendation: Manual review by authorized personnel required.\n\n"
            f"Note: Qwen AI is currently unavailable."
        )
    elif request_type == "checklist":
        return (
            f"INVESTIGATION CHECKLIST\n\n"
            f"1. Verify last known location: {location}\n"
            f"2. Review nearby camera feeds\n"
            f"3. Contact local shelters and hospitals\n"
            f"4. Check transportation hubs\n"
            f"5. Coordinate with local law enforcement\n"
            f"6. Review social media reports\n"
            f"7. Update case with any new information\n"
            f"8. Schedule next review\n\n"
            f"Note: Qwen AI is currently unavailable. This is a template checklist."
        )
    else:
        return f"AI analysis unavailable for {name}. Qwen service is not configured."
